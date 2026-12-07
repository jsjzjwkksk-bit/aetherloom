import Peer, { type DataConnection } from 'peerjs';
import type {
  ChatMessage,
  ConnectionState,
  DimensionId,
  GameMode,
  RemotePlayer,
  SandboxToolMode,
  WorldData,
  WorldEnvironment,
  WorldPreset,
  WorldSummary,
} from './types';
import { generateOpenWorld, generateRoomCode, getDimensionData, migrateWorldData } from './worldGen';

const PEER_PREFIX = 'aetherloom-room-';
const LOCAL_WORLDS_KEY = 'aetherloom_local_worlds_v1';
const AVATAR_COLORS = ['#F59E0B', '#2DD4BF', '#A78BFA', '#FB7185', '#38BDF8', '#4ADE80'];
const STUN_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function sanitizeText(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  return cleaned.slice(0, maxLen) || fallback;
}

function sanitizeDim(dim: unknown): DimensionId {
  if (dim === 'cavern' || dim === 'hell' || dim === 'aether') return dim;
  return 'overworld';
}

function randomRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

function summarizeLocalWorld(w: WorldData): WorldSummary {
  return {
    id: w.id,
    roomCode: w.roomCode,
    name: w.name,
    mode: w.mode ?? 'survival',
    seed: w.seed,
    preset: w.preset,
    objectCount: w.objects.length,
    creatureCount: w.creatures.length,
    discoveryCount: w.discoveredIds.length,
    bossesDefeated: w.defeatedBosses?.length ?? 0,
    updatedAt: w.updatedAt,
  };
}

function readLocalWorldMap(): Record<string, WorldData> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_WORLDS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, WorldData>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalWorldMap(map: Record<string, WorldData>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_WORLDS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function ensureDefaultLocalWorlds(): Record<string, WorldData> {
  const map = readLocalWorldMap();
  let dirty = false;
  if (!map['sunlit-realm']) {
    map['sunlit-realm'] = generateOpenWorld({
      id: 'sunlit-realm',
      roomCode: randomRoomCode(),
      name: 'Sunlit Realm',
      seed: 42107,
      preset: 'balanced',
      mode: 'survival',
    });
    dirty = true;
  }
  if (!map['creative-atelier']) {
    map['creative-atelier'] = generateOpenWorld({
      id: 'creative-atelier',
      roomCode: randomRoomCode(),
      name: 'Creative Atelier',
      seed: 88421,
      preset: 'crystal',
      mode: 'creative',
    });
    dirty = true;
  }
  if (dirty) writeLocalWorldMap(map);
  return map;
}

export function getLocalWorldById(worldId: string): WorldData {
  const map = ensureDefaultLocalWorlds();
  const existing = map[worldId] ?? map['sunlit-realm'];
  return migrateWorldData(existing);
}

export function listLocalWorlds(): WorldSummary[] {
  const map = ensureDefaultLocalWorlds();
  return Object.values(map)
    .map((w) => summarizeLocalWorld(migrateWorldData(w)))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function createLocalWorld(input: {
  name: string;
  seed: number;
  preset: WorldPreset;
  mode: GameMode;
}): WorldData {
  const map = ensureDefaultLocalWorlds();
  const id = `w_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`;
  const seed = Number.isFinite(input.seed) ? Math.floor(input.seed) : 42107;
  const world = generateOpenWorld({
    id,
    roomCode: generateRoomCode(seed + Math.floor(Math.random() * 9999)),
    name: sanitizeText(input.name, 40, 'New Realm'),
    seed,
    preset: input.preset,
    mode: input.mode,
  });
  map[id] = world;
  writeLocalWorldMap(map);
  return world;
}

export function saveLocalWorld(
  worldId: string,
  payload: { name?: string; env?: WorldEnvironment; world?: WorldData },
): boolean {
  const map = ensureDefaultLocalWorlds();
  const existing = payload.world ?? map[worldId];
  if (!existing) return false;
  const updated: WorldData = {
    ...existing,
    name: payload.name ? sanitizeText(payload.name, 40, existing.name) : existing.name,
    env: payload.env ? { ...existing.env, ...payload.env } : existing.env,
    updatedAt: Date.now(),
  };
  map[worldId] = updated;
  writeLocalWorldMap(map);
  return true;
}

export function deleteLocalWorld(worldId: string): WorldSummary[] | null {
  if (worldId === 'sunlit-realm') return null;
  const map = ensureDefaultLocalWorlds();
  if (!map[worldId]) return null;
  delete map[worldId];
  writeLocalWorldMap(map);
  return listLocalWorlds();
}

interface GuestPeer {
  conn: DataConnection;
  player: RemotePlayer;
}

export interface P2PJoinTarget {
  worldId?: string;
  roomCode?: string;
  playerId: string;
  name: string;
  color?: string;
}

export interface P2PTransportCallbacks {
  onConnectionChange: (state: ConnectionState) => void;
  onServerMessage: (msg: Record<string, unknown>) => void;
  getWorldSnapshot?: () => WorldData;
}

export class P2PRoomTransport {
  private peer: Peer | null = null;
  private hostConn: DataConnection | null = null;
  private readonly guests = new Map<string, GuestPeer>(); // playerId -> GuestPeer
  private readonly chatLog: ChatMessage[] = [];
  private isHost = false;
  private hostPlayer: RemotePlayer | null = null;
  private activeWorld: WorldData | null = null;
  private destroyed = false;
  private readonly cb: P2PTransportCallbacks;

  constructor(callbacks: P2PTransportCallbacks) {
    this.cb = callbacks;
  }

  public connect(target: P2PJoinTarget): void {
    this.teardown();
    this.destroyed = false;
    this.cb.onConnectionChange('connecting');

    if (target.roomCode && target.roomCode.trim().length >= 4) {
      this.joinAsGuest(target, target.roomCode.trim().toUpperCase());
    } else {
      const world = this.resolveHostWorld(target.worldId);
      const code =
        !world.roomCode || world.roomCode === 'AETHER' || world.roomCode === 'CREATE'
          ? randomRoomCode()
          : world.roomCode.toUpperCase();
      world.roomCode = code;
      this.activeWorld = world;
      this.startAsHost(target, world, 0);
    }
  }

  private resolveHostWorld(worldId?: string): WorldData {
    const snap = this.cb.getWorldSnapshot?.();
    if (snap && (!worldId || snap.id === worldId)) {
      return snap;
    }
    return getLocalWorldById(worldId ?? 'sunlit-realm');
  }

  private startAsHost(target: P2PJoinTarget, world: WorldData, attempt: number): void {
    this.isHost = true;
    const peerId = `${PEER_PREFIX}${world.roomCode.toUpperCase()}`;
    const peer = new Peer(peerId, { config: STUN_CONFIG });
    this.peer = peer;

    const hostColor =
      target.color && /^#[0-9a-fA-F]{6}$/.test(target.color) ? target.color : AVATAR_COLORS[0];

    this.hostPlayer = {
      id: target.playerId,
      name: sanitizeText(target.name, 24, 'Explorer'),
      color: hostColor,
      x: world.spawnX,
      y: world.spawnY,
      targetX: world.spawnX,
      targetY: world.spawnY,
      facing: 0,
      tool: 'explore',
      dimension: 'overworld',
      hp: 20,
      maxHp: 20,
      cursorX: world.spawnX,
      cursorY: world.spawnY,
      lastSeen: Date.now(),
    };

    peer.on('open', () => {
      if (this.destroyed || this.peer !== peer) return;
      this.cb.onConnectionChange('connected');
      this.cb.onServerMessage({
        type: 'room:init',
        playerId: target.playerId,
        color: hostColor,
        world,
        players: [],
        chat: this.chatLog.slice(-25),
      });
    });

    peer.on('connection', (conn) => {
      if (this.destroyed || this.peer !== peer) {
        conn.close();
        return;
      }
      this.attachGuestConnection(conn);
    });

    peer.on('error', (err) => {
      if (this.destroyed || this.peer !== peer) return;
      const errType = (err as { type?: string })?.type;
      if (errType === 'unavailable-id' && attempt < 3) {
        peer.destroy();
        this.peer = null;
        world.roomCode = randomRoomCode();
        this.startAsHost(target, world, attempt + 1);
        return;
      }
      this.cb.onConnectionChange('offline');
    });

    peer.on('disconnected', () => {
      if (this.destroyed || this.peer !== peer) return;
      try {
        peer.reconnect();
      } catch {
        this.cb.onConnectionChange('offline');
      }
    });
  }

  private attachGuestConnection(conn: DataConnection): void {
    let guestPlayerId: string | null = null;

    const detach = () => {
      if (!guestPlayerId) return;
      const entry = this.guests.get(guestPlayerId);
      this.guests.delete(guestPlayerId);
      const leftMsg = {
        type: 'player:left',
        playerId: guestPlayerId,
        name: entry?.player.name ?? 'Explorer',
      };
      this.cb.onServerMessage(leftMsg);
      this.broadcastToGuests(leftMsg);
      guestPlayerId = null;
    };

    conn.on('close', detach);
    conn.on('error', detach);

    conn.on('data', (raw) => {
      if (this.destroyed) return;
      const msg = this.parseIncoming(raw);
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'room:join') {
        const liveWorld = this.cb.getWorldSnapshot?.() ?? this.activeWorld;
        if (!liveWorld || !this.hostPlayer) {
          conn.send({ type: 'room:error', message: 'World not ready' });
          return;
        }
        let pid = sanitizeText(
          msg.playerId,
          32,
          `p_${Date.now().toString(36)}_${Math.floor(Math.random() * 9999)}`,
        );
        if (pid === this.hostPlayer.id || this.guests.has(pid)) {
          pid = `${pid.slice(0, 24)}_${Math.floor(Math.random() * 9999).toString(36)}`;
        }
        const color =
          typeof msg.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(msg.color)
            ? msg.color
            : AVATAR_COLORS[(this.guests.size + 1) % AVATAR_COLORS.length];

        const guestPlayer: RemotePlayer = {
          id: pid,
          name: sanitizeText(msg.name, 24, 'Explorer'),
          color,
          x: liveWorld.spawnX,
          y: liveWorld.spawnY,
          targetX: liveWorld.spawnX,
          targetY: liveWorld.spawnY,
          facing: 0,
          tool: 'explore',
          dimension: 'overworld',
          hp: 20,
          maxHp: 20,
          cursorX: liveWorld.spawnX,
          cursorY: liveWorld.spawnY,
          lastSeen: Date.now(),
        };

        guestPlayerId = pid;
        this.guests.set(pid, { conn, player: guestPlayer });

        const others: RemotePlayer[] = [
          this.hostPlayer,
          ...Array.from(this.guests.values())
            .filter((g) => g.player.id !== pid)
            .map((g) => g.player),
        ];

        conn.send({
          type: 'room:init',
          playerId: pid,
          color,
          world: liveWorld,
          players: others,
          chat: this.chatLog.slice(-25),
        });

        const joinedMsg = { type: 'player:joined', player: guestPlayer };
        this.cb.onServerMessage(joinedMsg);
        this.broadcastToGuests(joinedMsg, pid);
        return;
      }

      if (!guestPlayerId) return;
      const guest = this.guests.get(guestPlayerId);
      if (!guest) return;
      this.routeActionAsHost(msg, guest.player, false);
    });
  }

  private joinAsGuest(target: P2PJoinTarget, roomCode: string): void {
    this.isHost = false;
    const peer = new Peer({ config: STUN_CONFIG });
    this.peer = peer;
    const targetPeerId = `${PEER_PREFIX}${roomCode}`;

    peer.on('open', () => {
      if (this.destroyed || this.peer !== peer) return;
      const conn = peer.connect(targetPeerId, { reliable: true });
      this.hostConn = conn;

      conn.on('open', () => {
        if (this.destroyed || this.hostConn !== conn) return;
        this.cb.onConnectionChange('connected');
        conn.send({
          type: 'room:join',
          roomCode,
          playerId: target.playerId,
          name: target.name,
          color: target.color,
        });
      });

      conn.on('data', (raw) => {
        if (this.destroyed || this.hostConn !== conn) return;
        const msg = this.parseIncoming(raw);
        if (msg) this.cb.onServerMessage(msg);
      });

      conn.on('close', () => {
        if (this.destroyed || this.hostConn !== conn) return;
        this.hostConn = null;
        this.cb.onConnectionChange('offline');
      });

      conn.on('error', () => {
        if (this.destroyed || this.hostConn !== conn) return;
        this.cb.onConnectionChange('offline');
        this.cb.onServerMessage({
          type: 'room:error',
          message: `Could not connect to room ${roomCode}`,
        });
      });
    });

    peer.on('error', () => {
      if (this.destroyed || this.peer !== peer) return;
      this.cb.onConnectionChange('offline');
      this.cb.onServerMessage({
        type: 'room:error',
        message: `Room ${roomCode} not found or host offline`,
      });
    });
  }

  public send(payload: Record<string, unknown>): void {
    if (this.destroyed) return;
    if (this.isHost) {
      if (!this.hostPlayer) return;
      this.routeActionAsHost(payload, this.hostPlayer, true);
    } else if (this.hostConn && this.hostConn.open) {
      this.hostConn.send(payload);
    }
  }

  private routeActionAsHost(
    msg: Record<string, unknown>,
    sender: RemotePlayer,
    fromHost: boolean,
  ): void {
    const dim = sanitizeDim(msg.dimension ?? sender.dimension);
    const deliver = (out: Record<string, unknown>, includeSender = false) => {
      if (!fromHost || includeSender) {
        this.cb.onServerMessage(out);
      }
      this.broadcastToGuests(out, includeSender ? undefined : sender.id);
    };

    switch (msg.type) {
      case 'player:move': {
        if (typeof msg.x === 'number' && Number.isFinite(msg.x)) {
          sender.x = msg.x;
          sender.targetX = msg.x;
        }
        if (typeof msg.y === 'number' && Number.isFinite(msg.y)) {
          sender.y = msg.y;
          sender.targetY = msg.y;
        }
        if (typeof msg.facing === 'number' && Number.isFinite(msg.facing)) {
          sender.facing = msg.facing;
        }
        if (typeof msg.tool === 'string') {
          sender.tool = msg.tool as SandboxToolMode;
        }
        if (msg.dimension !== undefined) {
          sender.dimension = sanitizeDim(msg.dimension);
        }
        if (typeof msg.equippedItemId === 'string') {
          sender.equippedItemId = sanitizeText(msg.equippedItemId, 40) || undefined;
        } else if (msg.equippedItemId === null) {
          sender.equippedItemId = undefined;
        }
        if (typeof msg.hp === 'number' && Number.isFinite(msg.hp)) sender.hp = msg.hp;
        if (typeof msg.maxHp === 'number' && Number.isFinite(msg.maxHp)) sender.maxHp = msg.maxHp;
        if (typeof msg.cursorX === 'number' && Number.isFinite(msg.cursorX)) {
          sender.cursorX = msg.cursorX;
        }
        if (typeof msg.cursorY === 'number' && Number.isFinite(msg.cursorY)) {
          sender.cursorY = msg.cursorY;
        }
        sender.lastSeen = Date.now();
        deliver({ type: 'player:moved', player: { ...sender } });
        break;
      }
      case 'player:attack': {
        deliver({
          type: 'player:attacked',
          playerId: sender.id,
          dimension: dim,
          facing: typeof msg.facing === 'number' ? msg.facing : sender.facing,
        });
        break;
      }
      case 'tile:paint': {
        if (Array.isArray(msg.deltas) && msg.deltas.length > 0) {
          deliver({ type: 'tile:painted', deltas: msg.deltas, dimension: dim, by: sender.id });
        }
        break;
      }
      case 'object:place': {
        if (msg.object && typeof msg.object === 'object') {
          deliver({
            type: 'object:placed',
            object: { ...(msg.object as Record<string, unknown>), placedBy: sender.name },
            dimension: dim,
            by: sender.id,
          });
        }
        break;
      }
      case 'object:remove': {
        if (typeof msg.objectId === 'string') {
          deliver({ type: 'object:removed', objectId: msg.objectId, dimension: dim, by: sender.id });
        }
        break;
      }
      case 'object:toggle_lit': {
        if (typeof msg.objectId === 'string') {
          const liveWorld = this.cb.getWorldSnapshot?.() ?? this.activeWorld;
          const obj = liveWorld
            ? getDimensionData(liveWorld, dim).objects.find((o) => o.id === msg.objectId)
            : undefined;
          const nextLit = fromHost ? Boolean(obj?.lit) : !obj?.lit;
          deliver({
            type: 'object:lit_toggled',
            objectId: msg.objectId,
            lit: nextLit,
            dimension: dim,
          });
        }
        break;
      }
      case 'chest:loot': {
        if (typeof msg.objectId === 'string') {
          deliver({ type: 'chest:looted', objectId: msg.objectId, dimension: dim, by: sender.id });
        }
        break;
      }
      case 'chest:update_storage': {
        if (typeof msg.objectId === 'string' && Array.isArray(msg.storage)) {
          deliver({
            type: 'chest:storage_updated',
            objectId: msg.objectId,
            storage: msg.storage,
            dimension: dim,
            by: sender.id,
          });
        }
        break;
      }
      case 'creature:spawn': {
        if (msg.creature && typeof msg.creature === 'object') {
          deliver({
            type: 'creature:spawned',
            creature: msg.creature,
            dimension: dim,
            by: sender.id,
          });
        }
        break;
      }
      case 'creature:remove': {
        if (typeof msg.creatureId === 'string') {
          deliver({
            type: 'creature:removed',
            creatureId: msg.creatureId,
            dimension: dim,
            by: sender.id,
          });
        }
        break;
      }
      case 'hostile:damage': {
        if (typeof msg.hostileId === 'string') {
          const liveWorld = this.cb.getWorldSnapshot?.() ?? this.activeWorld;
          const dimData = liveWorld ? getDimensionData(liveWorld, dim) : null;
          const hostile = dimData?.hostiles.find((h) => h.id === msg.hostileId);
          const dmg = typeof msg.damage === 'number' && Number.isFinite(msg.damage) ? msg.damage : 1;
          const nextHp = hostile ? Math.max(0, fromHost ? hostile.hp : hostile.hp - dmg) : 0;
          const defeated = nextHp <= 0;
          const isBoss = Boolean(hostile?.isBoss);
          const archetype = hostile?.archetype ?? '';
          deliver({
            type: 'hostile:damaged',
            hostileId: msg.hostileId,
            hp: nextHp,
            defeated,
            isBoss,
            archetype,
            dimension: dim,
            by: sender.id,
          });
          if (defeated && isBoss) {
            const bossTitle =
              archetype === 'boss_aether_leviathan' ? 'Aether Leviathan' : 'Ashen Overlord';
            const bossMsg: ChatMessage = {
              id: `boss_${Date.now().toString(36)}`,
              sender: '',
              color: '#F59E0B',
              text: `${sender.name} defeated ${bossTitle}!`,
              kind: 'boss',
              timestamp: Date.now(),
            };
            this.chatLog.push(bossMsg);
            if (this.chatLog.length > 50) this.chatLog.shift();
            deliver(
              { type: 'boss:defeated', archetype, dimension: dim, byName: sender.name },
              true,
            );
            deliver({ type: 'chat:message', message: bossMsg }, true);
          }
        }
        break;
      }
      case 'discovery:unlock': {
        if (typeof msg.elementId === 'string') {
          deliver({
            type: 'discovery:unlocked',
            elementId: msg.elementId,
            customElement: msg.customElement,
            recipe: msg.recipe,
            newlyAdded: true,
            byName: sender.name,
            byColor: sender.color,
          });
        }
        break;
      }
      case 'secret:unlock': {
        if (typeof msg.secretId === 'string') {
          deliver({
            type: 'secret:unlocked',
            secretId: msg.secretId,
            dimension: dim,
            byName: sender.name,
          });
        }
        break;
      }
      case 'world:env': {
        if (msg.env && typeof msg.env === 'object') {
          deliver({ type: 'world:env_updated', env: msg.env });
        }
        break;
      }
      case 'chat:send': {
        if (typeof msg.text === 'string') {
          const cleanText = sanitizeText(msg.text, 240);
          if (!cleanText) return;
          const chatMsg: ChatMessage = {
            id: `msg_${Date.now().toString(36)}_${Math.floor(Math.random() * 9999)}`,
            sender: sender.name,
            color: sender.color,
            text: cleanText,
            kind: 'chat',
            timestamp: Date.now(),
          };
          this.chatLog.push(chatMsg);
          if (this.chatLog.length > 50) this.chatLog.shift();
          deliver({ type: 'chat:message', message: chatMsg }, true);
        }
        break;
      }
    }
  }

  private broadcastToGuests(payload: Record<string, unknown>, excludePlayerId?: string): void {
    for (const [pid, guest] of this.guests.entries()) {
      if (excludePlayerId && pid === excludePlayerId) continue;
      if (guest.conn.open) {
        guest.conn.send(payload);
      }
    }
  }

  private parseIncoming(raw: unknown): Record<string, unknown> | null {
    if (raw && typeof raw === 'object') return raw as Record<string, unknown>;
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
      } catch {
        return null;
      }
    }
    return null;
  }

  private teardown(): void {
    for (const guest of this.guests.values()) {
      try {
        guest.conn.close();
      } catch {
        // ignore
      }
    }
    this.guests.clear();
    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // ignore
      }
      this.hostConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.teardown();
  }
}
