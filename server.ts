import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import {
  WorldRoomStore,
  isValidWorldId,
  sanitizeDimension,
  sanitizeText,
  summarizeWorld,
} from './src/sandbox/roomStore.ts';
import type {
  ChatMessage,
  DimensionId,
  DiscoveryRecipeLog,
  ElementDef,
  LivingCreature,
  RemotePlayer,
  SandboxToolMode,
  TileDelta,
  WorldEnvironment,
  WorldObject,
} from './src/sandbox/types.ts';

interface PeerSession {
  ws: WebSocket;
  playerId: string;
  worldId: string;
  name: string;
  color: string;
  x: number;
  y: number;
  facing: number;
  tool: SandboxToolMode;
  dimension: DimensionId;
  equippedItemId?: string;
  hp: number;
  maxHp: number;
  cursorX: number;
  cursorY: number;
}

const VALID_TOOLS = new Set<string>(['explore', 'terrain', 'place', 'stamp', 'erase', 'pick']);
const AVATAR_COLORS = ['#F59E0B', '#2DD4BF', '#A78BFA', '#FB7185', '#38BDF8', '#4ADE80'];

const store = new WorldRoomStore();
const rooms = new Map<string, Map<string, PeerSession>>(); // worldId -> (playerId -> PeerSession)
const roomChats = new Map<string, ChatMessage[]>();
const dirtyWorlds = new Set<string>();

function getRoomPeers(worldId: string): Map<string, PeerSession> {
  let set = rooms.get(worldId);
  if (!set) {
    set = new Map();
    rooms.set(worldId, set);
  }
  return set;
}

function getRoomChat(worldId: string): ChatMessage[] {
  let list = roomChats.get(worldId);
  if (!list) {
    list = [];
    roomChats.set(worldId, list);
  }
  return list;
}

function peerToPublic(p: PeerSession): RemotePlayer {
  return {
    id: p.playerId,
    name: p.name,
    color: p.color,
    x: p.x,
    y: p.y,
    targetX: p.x,
    targetY: p.y,
    facing: p.facing,
    tool: p.tool,
    dimension: p.dimension,
    equippedItemId: p.equippedItemId,
    hp: p.hp,
    maxHp: p.maxHp,
    cursorX: p.cursorX,
    cursorY: p.cursorY,
    lastSeen: Date.now(),
  };
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(worldId: string, payload: unknown, excludePlayerId?: string): void {
  const peers = rooms.get(worldId);
  if (!peers) return;
  const serialized = JSON.stringify(payload);
  for (const [pid, peer] of peers.entries()) {
    if (excludePlayerId && pid === excludePlayerId) continue;
    if (peer.ws.readyState === WebSocket.OPEN) {
      peer.ws.send(serialized);
    }
  }
}

function markDirty(worldId: string): void {
  dirtyWorlds.add(worldId);
}

// Periodically flush dirty worlds to disk (debounced every 6s)
setInterval(() => {
  if (dirtyWorlds.size === 0) return;
  for (const wid of Array.from(dirtyWorlds)) {
    const w = store.getWorld(wid);
    if (w) store.saveWorldToDisk(w);
    dirtyWorlds.delete(wid);
  }
}, 6000);

async function bootstrapServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  const corsOrigin = process.env.CORS_ORIGIN?.trim() || '*';
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', corsOrigin);
    res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, status: 'ok' });
  });

  // === REST API: Persistent World Management ===
  app.get('/api/worlds', (_req, res) => {
    res.json({ worlds: store.listSummaries() });
  });

  app.post('/api/worlds', (req, res) => {
    const body = req.body ?? {};
    const created = store.createWorld({
      name: body.name,
      seed: typeof body.seed === 'number' ? body.seed : Number(body.seed),
      preset: body.preset,
      mode: body.mode,
    });
    res.status(201).json({ world: created, summary: summarizeWorld(created) });
  });

  app.get('/api/worlds/:id', (req, res) => {
    const id = req.params.id;
    if (!isValidWorldId(id)) {
      res.status(400).json({ error: 'Invalid world ID' });
      return;
    }
    const world = store.getWorld(id);
    if (!world) {
      res.status(404).json({ error: 'World not found' });
      return;
    }
    res.json({ world });
  });

  app.put('/api/worlds/:id', (req, res) => {
    const id = req.params.id;
    if (!isValidWorldId(id)) {
      res.status(400).json({ error: 'Invalid world ID' });
      return;
    }
    const world = store.getWorld(id);
    if (!world) {
      res.status(404).json({ error: 'World not found' });
      return;
    }
    const body = req.body ?? {};
    if (typeof body.name === 'string') {
      store.updateWorldMetadata(world, body.name);
    }
    if (body.env && typeof body.env === 'object') {
      store.updateEnvironment(world, body.env as Partial<WorldEnvironment>);
    }
    store.saveWorldToDisk(world);
    res.json({ summary: summarizeWorld(world) });
  });

  app.delete('/api/worlds/:id', (req, res) => {
    const id = req.params.id;
    if (!isValidWorldId(id)) {
      res.status(400).json({ error: 'Invalid world ID' });
      return;
    }
    const ok = store.deleteWorld(id);
    if (!ok) {
      res.status(404).json({ error: 'World not found' });
      return;
    }
    res.json({ ok: true, worlds: store.listSummaries() });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const world = store.getWorldByRoomCode(req.params.code);
    if (!world) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    res.json({ world, summary: summarizeWorld(world) });
  });

  // === Mount Vite Middleware (dev) or Built Static Dist (prod) ===
  const distDir = path.resolve(process.cwd(), 'dist');
  const hasBuiltDist = fs.existsSync(path.join(distDir, 'index.html'));
  const forceDev = process.argv.includes('--dev') || process.env.NODE_ENV === 'development';
  const isProd = !forceDev && (process.env.NODE_ENV === 'production' || hasBuiltDist);
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // === HTTP + Real-Time WebSocket Server on Port 3000 ===
  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws', maxPayload: 4 * 1024 * 1024 });

  wss.on('connection', (ws) => {
    let session: PeerSession | null = null;

    const detachSession = () => {
      if (!session) return;
      const peers = rooms.get(session.worldId);
      if (peers) {
        peers.delete(session.playerId);
        broadcastRoom(session.worldId, {
          type: 'player:left',
          playerId: session.playerId,
          name: session.name,
        });
      }
      session = null;
    };

    ws.on('close', detachSession);
    ws.on('error', detachSession);

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      // 1. Join a World Room (by worldId or roomCode)
      if (msg.type === 'room:join') {
        detachSession();
        const targetCode = typeof msg.roomCode === 'string' ? msg.roomCode : '';
        const targetId = typeof msg.worldId === 'string' ? msg.worldId : '';
        const world =
          (targetCode ? store.getWorldByRoomCode(targetCode) : undefined) ??
          (targetId ? store.getWorld(targetId) : undefined) ??
          store.getWorld('sunlit-realm');

        if (!world) {
          sendJson(ws, { type: 'room:error', message: 'World not found' });
          return;
        }

        const peers = getRoomPeers(world.id);
        let playerId = sanitizeText(
          msg.playerId,
          32,
          `p_${Date.now().toString(36)}_${Math.floor(Math.random() * 9999)}`,
        );
        const existingPeer = peers.get(playerId);
        if (existingPeer && existingPeer.ws !== ws && existingPeer.ws.readyState === WebSocket.OPEN) {
          playerId = `${playerId.slice(0, 24)}_${Math.floor(Math.random() * 9999).toString(36)}`;
        }
        const name = sanitizeText(msg.name, 24, 'Explorer');
        const color =
          typeof msg.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(msg.color)
            ? msg.color
            : AVATAR_COLORS[peers.size % AVATAR_COLORS.length];

        session = {
          ws,
          playerId,
          worldId: world.id,
          name,
          color,
          x: world.spawnX,
          y: world.spawnY,
          facing: 0,
          tool: 'explore',
          dimension: 'overworld',
          equippedItemId: undefined,
          hp: 20,
          maxHp: 20,
          cursorX: world.spawnX,
          cursorY: world.spawnY,
        };
        peers.set(playerId, session);

        const others = Array.from(peers.values())
          .filter((p) => p.playerId !== playerId)
          .map(peerToPublic);

        sendJson(ws, {
          type: 'room:init',
          playerId,
          color,
          world,
          players: others,
          chat: getRoomChat(world.id).slice(-25),
        });

        broadcastRoom(
          world.id,
          {
            type: 'player:joined',
            player: peerToPublic(session),
          },
          playerId,
        );
        return;
      }

      if (!session) return;
      const world = store.getWorld(session.worldId);
      if (!world) return;

      // 2. Real-time Explorer Presence, Dimension & Cursor
      if (msg.type === 'player:move') {
        if (typeof msg.x === 'number' && Number.isFinite(msg.x)) {
          session.x = Math.max(0, Math.min(world.width * 40, msg.x));
        }
        if (typeof msg.y === 'number' && Number.isFinite(msg.y)) {
          session.y = Math.max(0, Math.min(world.height * 40, msg.y));
        }
        if (typeof msg.facing === 'number' && Number.isFinite(msg.facing)) {
          session.facing = msg.facing;
        }
        if (typeof msg.tool === 'string' && VALID_TOOLS.has(msg.tool)) {
          session.tool = msg.tool as SandboxToolMode;
        }
        if (msg.dimension !== undefined) {
          session.dimension = sanitizeDimension(msg.dimension);
        }
        if (typeof msg.equippedItemId === 'string') {
          session.equippedItemId = sanitizeText(msg.equippedItemId, 40) || undefined;
        } else if (msg.equippedItemId === null) {
          session.equippedItemId = undefined;
        }
        if (typeof msg.hp === 'number' && Number.isFinite(msg.hp)) {
          session.hp = Math.max(0, Math.min(40, Math.round(msg.hp)));
        }
        if (typeof msg.maxHp === 'number' && Number.isFinite(msg.maxHp)) {
          session.maxHp = Math.max(1, Math.min(40, Math.round(msg.maxHp)));
        }
        if (typeof msg.cursorX === 'number' && Number.isFinite(msg.cursorX)) {
          session.cursorX = msg.cursorX;
        }
        if (typeof msg.cursorY === 'number' && Number.isFinite(msg.cursorY)) {
          session.cursorY = msg.cursorY;
        }
        broadcastRoom(
          session.worldId,
          {
            type: 'player:moved',
            player: peerToPublic(session),
          },
          session.playerId,
        );
        return;
      }

      // 2b. Remote Player Attack Swing Cue
      if (msg.type === 'player:attack') {
        const dim = sanitizeDimension(msg.dimension ?? session.dimension);
        const facing =
          typeof msg.facing === 'number' && Number.isFinite(msg.facing) ? msg.facing : session.facing;
        broadcastRoom(
          session.worldId,
          {
            type: 'player:attacked',
            playerId: session.playerId,
            dimension: dim,
            facing,
          },
          session.playerId,
        );
        return;
      }

      // 3. Terrain Painting Delta (Dimension-scoped)
      if (msg.type === 'tile:paint' && Array.isArray(msg.deltas)) {
        const dim = sanitizeDimension(msg.dimension);
        const applied = store.applyTileDeltas(world, msg.deltas as TileDelta[], dim);
        if (applied.length > 0) {
          markDirty(world.id);
          broadcastRoom(
            session.worldId,
            {
              type: 'tile:painted',
              deltas: applied,
              dimension: dim,
              by: session.playerId,
            },
            session.playerId,
          );
        }
        return;
      }

      // 4. Object Place / Remove / Interact / Chest Loot (Dimension-scoped & Idempotent)
      if (msg.type === 'object:place' && msg.object && typeof msg.object === 'object') {
        const dim = sanitizeDimension(msg.dimension);
        const added = store.addObjectIdempotent(
          world,
          {
            ...(msg.object as WorldObject),
            placedBy: session.name,
          },
          dim,
        );
        if (added) {
          markDirty(world.id);
          broadcastRoom(
            session.worldId,
            { type: 'object:placed', object: added, dimension: dim, by: session.playerId },
            session.playerId,
          );
        }
        return;
      }

      if (msg.type === 'object:remove' && typeof msg.objectId === 'string') {
        const dim = sanitizeDimension(msg.dimension);
        if (store.removeObject(world, msg.objectId, dim)) {
          markDirty(world.id);
          broadcastRoom(
            session.worldId,
            { type: 'object:removed', objectId: msg.objectId, dimension: dim, by: session.playerId },
            session.playerId,
          );
        }
        return;
      }

      if (msg.type === 'object:toggle_lit' && typeof msg.objectId === 'string') {
        const dim = sanitizeDimension(msg.dimension);
        const updated = store.toggleObjectLit(world, msg.objectId, dim);
        if (updated) {
          markDirty(world.id);
          broadcastRoom(
            session.worldId,
            { type: 'object:lit_toggled', objectId: updated.id, lit: updated.lit, dimension: dim },
            session.playerId,
          );
        }
        return;
      }

      if (msg.type === 'chest:loot' && typeof msg.objectId === 'string') {
        const dim = sanitizeDimension(msg.dimension);
        if (store.markChestLooted(world, msg.objectId, dim)) {
          markDirty(world.id);
          broadcastRoom(
            session.worldId,
            { type: 'chest:looted', objectId: msg.objectId, dimension: dim, by: session.playerId },
            session.playerId,
          );
        }
        return;
      }

      if (msg.type === 'chest:update_storage' && typeof msg.objectId === 'string' && Array.isArray(msg.storage)) {
        const dim = sanitizeDimension(msg.dimension);
        const saved = store.setChestStorage(world, msg.objectId, msg.storage, dim);
        if (saved) {
          markDirty(world.id);
          broadcastRoom(
            session.worldId,
            {
              type: 'chest:storage_updated',
              objectId: msg.objectId,
              storage: saved,
              dimension: dim,
              by: session.playerId,
            },
            session.playerId,
          );
        }
        return;
      }

      // 5. Creature Spawn / Remove (Dimension-scoped & Idempotent)
      if (msg.type === 'creature:spawn' && msg.creature && typeof msg.creature === 'object') {
        const dim = sanitizeDimension(msg.dimension);
        const added = store.addCreatureIdempotent(world, msg.creature as LivingCreature, dim);
        if (added) {
          markDirty(world.id);
          broadcastRoom(
            session.worldId,
            { type: 'creature:spawned', creature: added, dimension: dim, by: session.playerId },
            session.playerId,
          );
        }
        return;
      }

      if (msg.type === 'creature:remove' && typeof msg.creatureId === 'string') {
        const dim = sanitizeDimension(msg.dimension);
        if (store.removeCreature(world, msg.creatureId, dim)) {
          markDirty(world.id);
          broadcastRoom(
            session.worldId,
            { type: 'creature:removed', creatureId: msg.creatureId, dimension: dim, by: session.playerId },
            session.playerId,
          );
        }
        return;
      }

      // 5b. Hostile & Boss Combat Damage Sync (Dimension-scoped)
      if (msg.type === 'hostile:damage' && typeof msg.hostileId === 'string') {
        const dim = sanitizeDimension(msg.dimension);
        const rawDmg = typeof msg.damage === 'number' && Number.isFinite(msg.damage) ? msg.damage : 1;
        const res = store.damageHostile(world, msg.hostileId, rawDmg, dim);
        if (res) {
          markDirty(world.id);
          broadcastRoom(
            session.worldId,
            {
              type: 'hostile:damaged',
              hostileId: res.hostileId,
              hp: res.hp,
              defeated: res.defeated,
              isBoss: res.isBoss,
              archetype: res.archetype,
              dimension: dim,
              by: session.playerId,
            },
            session.playerId,
          );
          if (res.defeated && res.isBoss) {
            const bossTitle =
              res.archetype === 'boss_aether_leviathan' ? 'Aether Leviathan' : 'Ashen Overlord';
            const bossMsg: ChatMessage = {
              id: `boss_${Date.now().toString(36)}`,
              sender: '',
              color: '#F59E0B',
              text: `${session.name} defeated ${bossTitle}!`,
              kind: 'boss',
              timestamp: Date.now(),
            };
            const log = getRoomChat(session.worldId);
            log.push(bossMsg);
            if (log.length > 50) log.shift();
            broadcastRoom(session.worldId, {
              type: 'boss:defeated',
              archetype: res.archetype,
              dimension: dim,
              byName: session.name,
            });
            broadcastRoom(session.worldId, { type: 'chat:message', message: bossMsg });
          }
        }
        return;
      }

      // 6. Shared Crafting Discovery
      if (msg.type === 'discovery:unlock' && typeof msg.elementId === 'string') {
        const newlyAdded = store.unlockDiscovery(
          world,
          msg.elementId,
          msg.customElement as ElementDef | undefined,
          msg.recipe as DiscoveryRecipeLog | undefined,
        );
        markDirty(world.id);
        broadcastRoom(
          session.worldId,
          {
            type: 'discovery:unlocked',
            elementId: msg.elementId,
            customElement: msg.customElement,
            recipe: msg.recipe,
            newlyAdded,
            byName: session.name,
            byColor: session.color,
          },
          session.playerId,
        );
        return;
      }

      // 7. Secret Landmark Discovered
      if (msg.type === 'secret:unlock' && typeof msg.secretId === 'string') {
        const dim = sanitizeDimension(msg.dimension);
        if (store.unlockSecret(world, msg.secretId, dim)) {
          markDirty(world.id);
          broadcastRoom(
            session.worldId,
            { type: 'secret:unlocked', secretId: msg.secretId, dimension: dim, byName: session.name },
            session.playerId,
          );
        }
        return;
      }

      // 8. World Environment (Time / Weather)
      if (msg.type === 'world:env' && msg.env && typeof msg.env === 'object') {
        const updatedEnv = store.updateEnvironment(world, msg.env as Partial<WorldEnvironment>);
        markDirty(world.id);
        broadcastRoom(
          session.worldId,
          { type: 'world:env_updated', env: updatedEnv },
          session.playerId,
        );
        return;
      }

      // 9. Co-op Chat Message
      if (msg.type === 'chat:send' && typeof msg.text === 'string') {
        const cleanText = sanitizeText(msg.text, 240);
        if (!cleanText) return;
        const chatMsg: ChatMessage = {
          id: `msg_${Date.now().toString(36)}_${Math.floor(Math.random() * 9999)}`,
          sender: session.name,
          color: session.color,
          text: cleanText,
          kind: 'chat',
          timestamp: Date.now(),
        };
        const log = getRoomChat(session.worldId);
        log.push(chatMsg);
        if (log.length > 50) log.shift();
        broadcastRoom(session.worldId, { type: 'chat:message', message: chatMsg });
      }
    });
  });

  const PORT = Number(process.env.PORT ?? 3000);
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Aetherloom server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrapServer().catch((err) => {
  console.error('Failed to start Aetherloom server:', err);
  process.exit(1);
});
