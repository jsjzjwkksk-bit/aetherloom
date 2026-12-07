import {
  P2PRoomTransport,
  createLocalWorld,
  deleteLocalWorld,
  listLocalWorlds,
  saveLocalWorld,
} from './p2pRoom';
import type {
  ChatMessage,
  ConnectionState,
  DimensionId,
  DiscoveryRecipeLog,
  ElementDef,
  GameMode,
  InventorySlot,
  LivingCreature,
  RemotePlayer,
  SandboxToolMode,
  TileDelta,
  WorldData,
  WorldEnvironment,
  WorldObject,
  WorldPreset,
  WorldSummary,
} from './types';

export interface MultiplayerEvents {
  onConnectionChange: (state: ConnectionState) => void;
  onRoomInit: (payload: {
    playerId: string;
    color: string;
    world: WorldData;
    players: RemotePlayer[];
    chat: ChatMessage[];
  }) => void;
  onPlayerJoined: (player: RemotePlayer) => void;
  onPlayerMoved: (player: RemotePlayer) => void;
  onPlayerAttacked: (playerId: string, dimension: DimensionId, facing: number) => void;
  onPlayerLeft: (playerId: string, name: string) => void;
  onTilesPainted: (deltas: TileDelta[], dimension: DimensionId) => void;
  onObjectPlaced: (object: WorldObject, dimension: DimensionId) => void;
  onObjectRemoved: (objectId: string, dimension: DimensionId) => void;
  onObjectLitToggled: (objectId: string, lit: boolean, dimension: DimensionId) => void;
  onChestLooted: (objectId: string, dimension: DimensionId) => void;
  onChestStorageUpdated?: (
    objectId: string,
    storage: Array<InventorySlot | null>,
    dimension: DimensionId,
  ) => void;
  onCreatureSpawned: (creature: LivingCreature, dimension: DimensionId) => void;
  onCreatureRemoved: (creatureId: string, dimension: DimensionId) => void;
  onHostileDamaged: (payload: {
    hostileId: string;
    hp: number;
    defeated: boolean;
    isBoss: boolean;
    archetype: string;
    dimension: DimensionId;
  }) => void;
  onBossDefeated: (archetype: string, dimension: DimensionId, byName: string) => void;
  onDiscoveryUnlocked: (payload: {
    elementId: string;
    customElement?: ElementDef;
    recipe?: DiscoveryRecipeLog;
    newlyAdded: boolean;
    byName: string;
    byColor: string;
  }) => void;
  onSecretUnlocked: (secretId: string, dimension: DimensionId, byName: string) => void;
  onEnvUpdated: (env: WorldEnvironment) => void;
  onChatMessage: (message: ChatMessage) => void;
  onRoomError: (message: string) => void;
  getWorldSnapshot?: () => WorldData;
}

function getApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_SERVER_URL as string | undefined)?.trim();
  if (!raw) return '';
  return raw.replace(/\/+$/, '');
}

function shouldUseP2P(): boolean {
  if (getApiBaseUrl()) return false;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host !== 'localhost' && host !== '127.0.0.1';
}

function getWsUrl(): string {
  const base = getApiBaseUrl();
  if (base) {
    if (base.startsWith('https://')) return `wss://${base.slice('https://'.length)}/ws`;
    if (base.startsWith('http://')) return `ws://${base.slice('http://'.length)}/ws`;
    if (base.startsWith('wss://') || base.startsWith('ws://')) return `${base}/ws`;
    return `wss://${base}/ws`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private p2p: P2PRoomTransport | null = null;
  private reconnectTimer: number | null = null;
  private destroyed = false;
  private joinTarget: {
    worldId?: string;
    roomCode?: string;
    playerId: string;
    name: string;
    color?: string;
  } | null = null;
  private readonly events: MultiplayerEvents;

  constructor(events: MultiplayerEvents) {
    this.events = events;
  }

  public connect(target: {
    worldId?: string;
    roomCode?: string;
    playerId: string;
    name: string;
    color?: string;
  }): void {
    this.joinTarget = target;
    this.clearReconnect();
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.onmessage = null;
      this.ws.close();
      this.ws = null;
    }
    if (shouldUseP2P()) {
      if (!this.p2p) {
        this.p2p = new P2PRoomTransport({
          onConnectionChange: (state) => this.events.onConnectionChange(state),
          onServerMessage: (msg) => this.handleMessage(msg),
          getWorldSnapshot: this.events.getWorldSnapshot,
        });
      }
      this.p2p.connect(target);
      return;
    }
    this.openSocket();
  }

  private openSocket(): void {
    if (this.destroyed || !this.joinTarget || typeof window === 'undefined') return;
    this.events.onConnectionChange('connecting');

    const wsUrl = getWsUrl();

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        if (this.destroyed || this.ws !== ws) return;
        this.events.onConnectionChange('connected');
        if (this.joinTarget) {
          this.send({
            type: 'room:join',
            worldId: this.joinTarget.worldId,
            roomCode: this.joinTarget.roomCode,
            playerId: this.joinTarget.playerId,
            name: this.joinTarget.name,
            color: this.joinTarget.color,
          });
        }
      };

      ws.onmessage = (ev) => {
        if (this.destroyed) return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        this.handleMessage(msg);
      };

      ws.onerror = () => {
        // handled on close
      };

      ws.onclose = () => {
        if (this.destroyed) return;
        if (this.ws === ws) this.ws = null;
        this.events.onConnectionChange('offline');
        this.scheduleReconnect();
      };
    } catch {
      this.events.onConnectionChange('offline');
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.destroyed || this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, 2400);
  }

  private clearReconnect(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private handleMessage(msg: Record<string, unknown>): void {
    const dim = (typeof msg.dimension === 'string' ? msg.dimension : 'overworld') as DimensionId;
    switch (msg.type) {
      case 'room:init':
        this.events.onRoomInit({
          playerId: String(msg.playerId ?? ''),
          color: String(msg.color ?? '#F59E0B'),
          world: msg.world as WorldData,
          players: (msg.players as RemotePlayer[]) ?? [],
          chat: (msg.chat as ChatMessage[]) ?? [],
        });
        break;
      case 'player:joined':
        if (msg.player) this.events.onPlayerJoined(msg.player as RemotePlayer);
        break;
      case 'player:moved':
        if (msg.player) this.events.onPlayerMoved(msg.player as RemotePlayer);
        break;
      case 'player:attacked':
        this.events.onPlayerAttacked(
          String(msg.playerId ?? ''),
          dim,
          typeof msg.facing === 'number' ? msg.facing : 0,
        );
        break;
      case 'player:left':
        this.events.onPlayerLeft(String(msg.playerId ?? ''), String(msg.name ?? ''));
        break;
      case 'tile:painted':
        if (Array.isArray(msg.deltas)) this.events.onTilesPainted(msg.deltas as TileDelta[], dim);
        break;
      case 'object:placed':
        if (msg.object) this.events.onObjectPlaced(msg.object as WorldObject, dim);
        break;
      case 'object:removed':
        if (typeof msg.objectId === 'string') this.events.onObjectRemoved(msg.objectId, dim);
        break;
      case 'object:lit_toggled':
        if (typeof msg.objectId === 'string') {
          this.events.onObjectLitToggled(msg.objectId, Boolean(msg.lit), dim);
        }
        break;
      case 'chest:looted':
        if (typeof msg.objectId === 'string') {
          this.events.onChestLooted(msg.objectId, dim);
        }
        break;
      case 'chest:storage_updated':
        if (typeof msg.objectId === 'string' && Array.isArray(msg.storage)) {
          this.events.onChestStorageUpdated?.(
            msg.objectId,
            msg.storage as Array<InventorySlot | null>,
            dim,
          );
        }
        break;
      case 'creature:spawned':
        if (msg.creature) this.events.onCreatureSpawned(msg.creature as LivingCreature, dim);
        break;
      case 'creature:removed':
        if (typeof msg.creatureId === 'string') this.events.onCreatureRemoved(msg.creatureId, dim);
        break;
      case 'hostile:damaged':
        if (typeof msg.hostileId === 'string') {
          this.events.onHostileDamaged({
            hostileId: msg.hostileId,
            hp: Number(msg.hp ?? 0),
            defeated: Boolean(msg.defeated),
            isBoss: Boolean(msg.isBoss),
            archetype: String(msg.archetype ?? ''),
            dimension: dim,
          });
        }
        break;
      case 'boss:defeated':
        this.events.onBossDefeated(
          String(msg.archetype ?? ''),
          dim,
          String(msg.byName ?? 'Explorer'),
        );
        break;
      case 'discovery:unlocked':
        this.events.onDiscoveryUnlocked({
          elementId: String(msg.elementId ?? ''),
          customElement: msg.customElement as ElementDef | undefined,
          recipe: msg.recipe as DiscoveryRecipeLog | undefined,
          newlyAdded: Boolean(msg.newlyAdded),
          byName: String(msg.byName ?? 'Explorer'),
          byColor: String(msg.byColor ?? '#F59E0B'),
        });
        break;
      case 'secret:unlocked':
        this.events.onSecretUnlocked(
          String(msg.secretId ?? ''),
          dim,
          String(msg.byName ?? 'Explorer'),
        );
        break;
      case 'world:env_updated':
        if (msg.env) this.events.onEnvUpdated(msg.env as WorldEnvironment);
        break;
      case 'chat:message':
        if (msg.message) this.events.onChatMessage(msg.message as ChatMessage);
        break;
      case 'room:error':
        this.events.onRoomError(String(msg.message ?? 'Connection error'));
        break;
    }
  }

  public send(payload: Record<string, unknown>): void {
    if (this.p2p) {
      this.p2p.send(payload);
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public sendMove(
    x: number,
    y: number,
    facing: number,
    tool: SandboxToolMode,
    cursorX: number,
    cursorY: number,
    dimension: DimensionId,
    equippedItemId?: string | null,
    hp?: number,
    maxHp?: number,
  ): void {
    this.send({
      type: 'player:move',
      x,
      y,
      facing,
      tool,
      cursorX,
      cursorY,
      dimension,
      equippedItemId: equippedItemId ?? null,
      hp,
      maxHp,
    });
  }

  public sendPlayerAttack(dimension: DimensionId, facing: number): void {
    this.send({ type: 'player:attack', dimension, facing });
  }

  public sendTileDeltas(deltas: TileDelta[], dimension: DimensionId): void {
    if (deltas.length === 0) return;
    this.send({ type: 'tile:paint', deltas, dimension });
  }

  public sendPlaceObject(object: WorldObject, dimension: DimensionId): void {
    this.send({ type: 'object:place', object, dimension });
  }

  public sendRemoveObject(objectId: string, dimension: DimensionId): void {
    this.send({ type: 'object:remove', objectId, dimension });
  }

  public sendToggleLit(objectId: string, dimension: DimensionId): void {
    this.send({ type: 'object:toggle_lit', objectId, dimension });
  }

  public sendChestLoot(objectId: string, dimension: DimensionId): void {
    this.send({ type: 'chest:loot', objectId, dimension });
  }

  public sendChestStorage(
    objectId: string,
    storage: Array<InventorySlot | null>,
    dimension: DimensionId,
  ): void {
    this.send({ type: 'chest:update_storage', objectId, storage, dimension });
  }

  public sendSpawnCreature(creature: LivingCreature, dimension: DimensionId): void {
    this.send({ type: 'creature:spawn', creature, dimension });
  }

  public sendRemoveCreature(creatureId: string, dimension: DimensionId): void {
    this.send({ type: 'creature:remove', creatureId, dimension });
  }

  public sendHostileDamage(hostileId: string, damage: number, dimension: DimensionId): void {
    this.send({ type: 'hostile:damage', hostileId, damage, dimension });
  }

  public sendDiscovery(
    elementId: string,
    customElement?: ElementDef,
    recipe?: DiscoveryRecipeLog,
  ): void {
    this.send({ type: 'discovery:unlock', elementId, customElement, recipe });
  }

  public sendSecretUnlock(secretId: string, dimension: DimensionId): void {
    this.send({ type: 'secret:unlock', secretId, dimension });
  }

  public sendEnv(env: Partial<WorldEnvironment>): void {
    this.send({ type: 'world:env', env });
  }

  public sendChat(text: string): void {
    this.send({ type: 'chat:send', text });
  }

  public destroy(): void {
    this.destroyed = true;
    this.clearReconnect();
    if (this.p2p) {
      this.p2p.destroy();
      this.p2p = null;
    }
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.onmessage = null;
      this.ws.close();
      this.ws = null;
    }
  }
}

// === REST World Management Helpers ===
export async function fetchSavedWorlds(): Promise<WorldSummary[]> {
  if (shouldUseP2P()) return listLocalWorlds();
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/worlds`);
    if (!res.ok) return listLocalWorlds();
    const data = (await res.json()) as { worlds?: WorldSummary[] };
    return data.worlds ?? [];
  } catch {
    return listLocalWorlds();
  }
}

export async function createServerWorld(input: {
  name: string;
  seed: number;
  preset: WorldPreset;
  mode: GameMode;
}): Promise<WorldData | null> {
  if (shouldUseP2P()) return createLocalWorld(input);
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/worlds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) return createLocalWorld(input);
    const data = (await res.json()) as { world?: WorldData };
    return data.world ?? null;
  } catch {
    return createLocalWorld(input);
  }
}

export async function saveServerWorld(
  worldId: string,
  payload: { name?: string; env?: WorldEnvironment },
): Promise<boolean> {
  if (shouldUseP2P()) return saveLocalWorld(worldId, payload);
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/worlds/${encodeURIComponent(worldId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return saveLocalWorld(worldId, payload);
  }
}

export async function deleteServerWorld(worldId: string): Promise<WorldSummary[] | null> {
  if (shouldUseP2P()) return deleteLocalWorld(worldId);
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/worlds/${encodeURIComponent(worldId)}`, {
      method: 'DELETE',
    });
    if (!res.ok) return deleteLocalWorld(worldId);
    const data = (await res.json()) as { worlds?: WorldSummary[] };
    return data.worlds ?? [];
  } catch {
    return deleteLocalWorld(worldId);
  }
}

export async function lookupRoomByCode(code: string): Promise<WorldData | null> {
  const clean = code.trim().toUpperCase();
  if (shouldUseP2P()) {
    if (clean.length < 4) return null;
    return { roomCode: clean } as WorldData;
  }
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/rooms/${encodeURIComponent(clean)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { world?: WorldData };
    return data.world ?? null;
  } catch {
    return null;
  }
}
