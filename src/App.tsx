import { useCallback, useEffect, useRef, useState } from 'react';
import { ClassicArenaView } from './components/ClassicArenaView';
import { AetherTitleScreen } from './components/sandbox/AetherTitleScreen';
import {
  CoopPanel,
  EnvPanel,
  SandboxPauseModal,
  SurvivalDeathModal,
} from './components/sandbox/CoopAndEnvPanels';
import { ChestStorageModal } from './components/sandbox/ChestStorageModal';
import { CruciblePanel } from './components/sandbox/CruciblePanel';
import { InventoryCraftModal } from './components/sandbox/InventoryCraftModal';
import { ProgressionModal } from './components/sandbox/ProgressionModal';
import { SandboxHud } from './components/sandbox/SandboxHud';
import { WorldHubModal } from './components/sandbox/WorldHubModal';
import {
  loadSavedLanguage,
  pickText,
  saveLanguage,
  UI_STRINGS,
  type Language,
} from './i18n/translations';
import { AetherloomEngine, loadSavedPlayerName } from './sandbox/engine';
import { saveServerWorld } from './sandbox/multiplayerClient';
import { createEmptyEquipment, createStarterInventory } from './sandbox/survivalData';
import type {
  ArmorSlotType,
  ChatMessage,
  CraftingStation,
  DimensionId,
  DiscoveryRecipeLog,
  ElementDef,
  InventorySlot,
  SandboxHudSnapshot,
  SandboxToolMode,
  SculptStampId,
  TerrainType,
  WeatherType,
  WorldData,
} from './sandbox/types';

type AppMode = 'sandbox' | 'classic';
type SandboxPhase = 'title' | 'playing' | 'paused';

const INITIAL_HUD: SandboxHudSnapshot = {
  worldId: 'sunlit-realm',
  worldName: 'Sunlit Realm',
  roomCode: 'AETHER',
  mode: 'survival',
  dimension: 'overworld',
  biome: 'meadow',
  playerX: 1920,
  playerY: 1920,
  zoom: 1,
  hp: 20,
  maxHp: 20,
  hunger: 20,
  maxHunger: 20,
  armorDefense: 0,
  xp: 0,
  level: 1,
  isDead: false,
  hotbarIndex: 0,
  inventory: createStarterInventory(),
  equipment: createEmptyEquipment(),
  nearWorkbench: false,
  nearFurnace: false,
  activeBoss: null,
  defeatedBosses: [],
  completedGoalsCount: 0,
  totalGoalsCount: 9,
  hostileCount: 0,
  tool: 'explore',
  brushSize: 1,
  selectedTerrain: 'shallow_water',
  selectedElementId: 'cottage',
  selectedStamp: 'forest',
  discoveredCount: 19,
  objectCount: 0,
  creatureCount: 0,
  secretsFound: 0,
  secretsTotal: 6,
  env: { timeOfDay: 0.45, autoCycle: true, weather: 'clear' },
  connection: 'offline',
  remotePlayers: [],
  toast: null,
  lang: 'en',
  muted: false,
};

export default function App() {
  const [appMode, setAppMode] = useState<AppMode>('sandbox');
  const [lang, setLang] = useState<Language>(() => loadSavedLanguage());
  const [phase, setPhase] = useState<SandboxPhase>('title');
  const [hud, setHud] = useState<SandboxHudSnapshot>(() => ({ ...INITIAL_HUD, lang: loadSavedLanguage() }));

  const [discoveredIds, setDiscoveredIds] = useState<string[]>([]);
  const [customElements, setCustomElements] = useState<Record<string, ElementDef>>({});
  const [recipeLog, setRecipeLog] = useState<DiscoveryRecipeLog[]>([]);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [playerName, setPlayerName] = useState<string>(() => loadSavedPlayerName());

  // UI Drawers & Modals
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [inventoryStation, setInventoryStation] = useState<CraftingStation>('hand');
  const [openChestId, setOpenChestId] = useState<string | null>(null);
  const [chestStorage, setChestStorage] = useState<Array<InventorySlot | null>>([]);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [crucibleOpen, setCrucibleOpen] = useState(false);
  const [coopOpen, setCoopOpen] = useState(false);
  const [envOpen, setEnvOpen] = useState(false);
  const [showMinimap, setShowMinimap] = useState(true);
  const [worldHubState, setWorldHubState] = useState<{ open: boolean; tab: 'saved' | 'create' | 'join' }>({
    open: false,
    tab: 'saved',
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<AetherloomEngine | null>(null);

  // Sync HTML lang + dir + document title whenever language changes
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title =
      lang === 'ar' ? 'نسج العوالم — عالم البقاء والإبداع' : 'Aetherloom — Sandbox Survival & Creative';
    saveLanguage(lang);
    engineRef.current?.setLanguage(lang);
  }, [lang]);

  // Mount isolated Aetherloom Canvas Engine once when in sandbox mode
  useEffect(() => {
    if (appMode !== 'sandbox') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new AetherloomEngine(
      canvas,
      {
        onHudChange: (nextHud) => setHud(nextHud),
        onWorldInventoryChange: (ids, custom, log) => {
          setDiscoveredIds(ids);
          setCustomElements(custom);
          setRecipeLog(log);
        },
        onChatChange: (messages) => setChat(messages),
        onOpenStation: (station) => {
          setOpenChestId(null);
          setInventoryStation(station);
          setInventoryOpen(true);
        },
        onOpenChest: (chestId) => {
          setInventoryOpen(false);
          setGoalsOpen(false);
          setOpenChestId(chestId);
          setChestStorage(engine.getChestStorage(chestId));
        },
        onChestChange: (chestId, storage) => {
          setOpenChestId((curr) => {
            if (curr === chestId) {
              setChestStorage(storage);
            }
            return curr;
          });
        },
      },
      lang,
    );
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    const modeParam = params.get('mode');
    const autostart = params.get('autostart') === '1';

    if (roomParam && roomParam.trim().length >= 4) {
      engine.connectToWorld({ roomCode: roomParam.trim().toUpperCase() });
      engine.enterPlay(false);
      setPhase('playing');
    } else if (modeParam === 'creative') {
      engine.connectToWorld({ worldId: 'creative-atelier' });
      if (autostart) {
        engine.enterPlay(false);
        setPhase('playing');
      } else {
        document.body.dataset.state = 'title';
      }
    } else {
      engine.connectToWorld({ worldId: 'sunlit-realm' });
      if (autostart) {
        engine.enterPlay(false);
        setPhase('playing');
      } else {
        document.body.dataset.state = 'title';
      }
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appMode]);

  // Global keyboard shortcuts for Sandbox Panels (I = Inventory, G = Goals, C = Crucible, E = Co-op, M = Minimap, Escape)
  useEffect(() => {
    if (appMode !== 'sandbox') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement) {
        const tag = e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      }
      if (phase === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          engineRef.current?.switchQuickMode('survival');
          setPhase('playing');
        }
        return;
      }
      if (e.code === 'Escape') {
        if (inventoryOpen || openChestId !== null || goalsOpen || crucibleOpen || coopOpen || envOpen || worldHubState.open) {
          setInventoryOpen(false);
          setOpenChestId(null);
          setGoalsOpen(false);
          setCrucibleOpen(false);
          setCoopOpen(false);
          setEnvOpen(false);
          setWorldHubState((s) => ({ ...s, open: false }));
          return;
        }
        setPhase((prev) => {
          const next = prev === 'paused' ? 'playing' : 'paused';
          engineRef.current?.setPaused(next === 'paused');
          return next;
        });
        return;
      }
      if (phase !== 'playing' || hud.isDead) return;
      if (e.code === 'KeyI' && hud.mode === 'survival') {
        setGoalsOpen(false);
        setInventoryStation(hud.nearFurnace ? 'furnace' : hud.nearWorkbench ? 'workbench' : 'hand');
        setInventoryOpen((v) => !v);
      } else if (e.code === 'KeyG') {
        setInventoryOpen(false);
        setGoalsOpen((v) => !v);
      } else if (e.code === 'KeyC') {
        setCrucibleOpen((v) => !v);
      } else if (e.code === 'KeyE') {
        setEnvOpen(false);
        setCoopOpen((v) => !v);
      } else if (e.code === 'KeyM') {
        setShowMinimap((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    appMode,
    phase,
    hud.mode,
    hud.isDead,
    hud.nearWorkbench,
    hud.nearFurnace,
    inventoryOpen,
    openChestId,
    goalsOpen,
    crucibleOpen,
    coopOpen,
    envOpen,
    worldHubState.open,
  ]);

  const handleToggleLanguage = useCallback(() => {
    setLang((prev) => (prev === 'en' ? 'ar' : 'en'));
  }, []);

  const handlePlaySurvival = useCallback(() => {
    engineRef.current?.switchQuickMode('survival');
    setPhase('playing');
  }, []);

  const handlePlayCreative = useCallback(() => {
    setInventoryOpen(false);
    engineRef.current?.switchQuickMode('creative');
    setPhase('playing');
  }, []);

  const handleReturnTitle = useCallback(() => {
    setInventoryOpen(false);
    setGoalsOpen(false);
    setCrucibleOpen(false);
    setCoopOpen(false);
    setEnvOpen(false);
    engineRef.current?.returnToTitle();
    setPhase('title');
  }, []);

  const handleTogglePause = useCallback(() => {
    setPhase((prev) => {
      const next = prev === 'paused' ? 'playing' : 'paused';
      engineRef.current?.setPaused(next === 'paused');
      return next;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleSelectHotbarSlot = useCallback((idx: number) => engineRef.current?.selectHotbarSlot(idx), []);
  const handleEatFood = useCallback(() => {
    engineRef.current?.eatHeldOrBestFood();
  }, []);
  const handleTravelDimension = useCallback((dim: DimensionId) => {
    engineRef.current?.enterDimension(dim);
  }, []);
  const handleEquipOrUseSlot = useCallback((idx: number) => engineRef.current?.equipOrUseSlot(idx), []);
  const handleUnequipArmor = useCallback((slot: ArmorSlotType) => engineRef.current?.unequipArmor(slot), []);
  const handleCraftRecipe = useCallback((recipeId: string) => {
    engineRef.current?.craftSurvivalRecipe(recipeId);
  }, []);
  const handleRespawn = useCallback(() => {
    engineRef.current?.respawnPlayer();
  }, []);

  const handleSelectTool = useCallback((tool: SandboxToolMode) => engineRef.current?.setTool(tool), []);
  const handleSelectBrushSize = useCallback((s: 1 | 2 | 3) => engineRef.current?.setBrushSize(s), []);
  const handleSelectTerrain = useCallback((t: TerrainType) => engineRef.current?.setSelectedTerrain(t), []);
  const handleSelectElement = useCallback((id: string) => engineRef.current?.setSelectedElement(id), []);
  const handleSelectStamp = useCallback((st: SculptStampId) => engineRef.current?.setSelectedStamp(st), []);

  const handleCombine = useCallback((idA: string, idB: string) => {
    return engineRef.current?.combineInCrucible(idA, idB) ?? null;
  }, []);

  const handleSaveWorld = useCallback(async () => {
    const snap = engineRef.current?.getWorldSnapshot();
    if (!snap) return;
    await saveServerWorld(snap.id, { name: snap.name, env: snap.env });
    setHud((prev) => ({
      ...prev,
      toast: { text: pickText(UI_STRINGS.savedToast, lang), accent: '#34D399', id: Date.now() },
    }));
  }, [lang]);

  const handleSelectWorldId = useCallback((worldId: string) => {
    setInventoryOpen(false);
    setGoalsOpen(false);
    engineRef.current?.connectToWorld({ worldId });
    engineRef.current?.enterPlay(true);
    setPhase('playing');
  }, []);

  const handleWorldCreated = useCallback((world: WorldData) => {
    setInventoryOpen(false);
    setGoalsOpen(false);
    engineRef.current?.loadWorldObject(world, true);
    engineRef.current?.enterPlay(true);
    setPhase('playing');
  }, []);

  const handleJoinRoomCode = useCallback((code: string) => {
    setInventoryOpen(false);
    setGoalsOpen(false);
    engineRef.current?.connectToWorld({ roomCode: code });
    engineRef.current?.enterPlay(true);
    setPhase('playing');
  }, []);

  const handleMinimapCanvasReady = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(canvas);
  }, []);

  const handleMinimapTeleport = useCallback((nx: number, ny: number) => {
    engineRef.current?.teleportToNormalized(nx, ny);
  }, []);

  const handleChangePlayerName = useCallback((name: string) => {
    const clean = name.trim().slice(0, 24);
    if (!clean) return;
    setPlayerName(clean);
    engineRef.current?.setPlayerName(clean);
  }, []);

  const handleSendChat = useCallback((text: string) => {
    engineRef.current?.sendChatMessage(text);
  }, []);

  const handleSetTime = useCallback((val: number) => engineRef.current?.setTimeOfDay(val), []);
  const handleSetAutoCycle = useCallback((auto: boolean) => engineRef.current?.setAutoCycle(auto), []);
  const handleSetWeather = useCallback((w: WeatherType) => engineRef.current?.setWeather(w), []);

  const handleDepositToChest = useCallback(
    (invIndex: number, moveAll: boolean) => {
      if (!openChestId) return;
      engineRef.current?.depositToChest(openChestId, invIndex, moveAll);
    },
    [openChestId],
  );

  const handleWithdrawFromChest = useCallback(
    (chestIndex: number, moveAll: boolean) => {
      if (!openChestId) return;
      engineRef.current?.withdrawFromChest(openChestId, chestIndex, moveAll);
    },
    [openChestId],
  );

  const handleTakeAllFromChest = useCallback(() => {
    if (!openChestId || !engineRef.current) return;
    const slots = engineRef.current.getChestStorage(openChestId);
    for (let i = 0; i < slots.length; i += 1) {
      if (slots[i]) engineRef.current.withdrawFromChest(openChestId, i, true);
    }
  }, [openChestId]);

  if (appMode === 'classic') {
    return <ClassicArenaView lang={lang} onExitClassic={() => setAppMode('sandbox')} />;
  }

  const progressionGoals = engineRef.current?.getProgressionGoals() ?? [];

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#121614]">
      {/* Isolated Live Open-World Canvas */}
      <div className="fixed inset-0 z-0">
        <canvas
          ref={canvasRef}
          data-testid="sandbox-canvas"
          className="block w-full h-full cursor-crosshair"
        />
      </div>

      {phase === 'title' && (
        <AetherTitleScreen
          lang={lang}
          muted={hud.muted}
          worldName={hud.worldName}
          roomCode={hud.roomCode}
          onPlaySurvival={handlePlaySurvival}
          onPlayCreative={handlePlayCreative}
          onOpenWorlds={() => setWorldHubState({ open: true, tab: 'saved' })}
          onOpenJoinRoom={() => setWorldHubState({ open: true, tab: 'join' })}
          onOpenClassicArena={() => setAppMode('classic')}
          onToggleLanguage={handleToggleLanguage}
          onToggleMute={handleToggleMute}
        />
      )}

      {phase !== 'title' && (
        <SandboxHud
          hud={hud}
          discoveredIds={discoveredIds}
          customElements={customElements}
          showMinimap={showMinimap}
          inventoryOpen={inventoryOpen}
          goalsOpen={goalsOpen}
          crucibleOpen={crucibleOpen}
          coopOpen={coopOpen}
          envOpen={envOpen}
          onSelectHotbarSlot={handleSelectHotbarSlot}
          onEatFood={handleEatFood}
          onTravelDimension={handleTravelDimension}
          onSelectTool={handleSelectTool}
          onSelectBrushSize={handleSelectBrushSize}
          onSelectTerrain={handleSelectTerrain}
          onSelectElement={handleSelectElement}
          onSelectStamp={handleSelectStamp}
          onToggleInventory={() => {
            setGoalsOpen(false);
            setInventoryStation(hud.nearFurnace ? 'furnace' : hud.nearWorkbench ? 'workbench' : 'hand');
            setInventoryOpen((v) => !v);
          }}
          onToggleGoals={() => {
            setInventoryOpen(false);
            setGoalsOpen((v) => !v);
          }}
          onToggleCrucible={() => setCrucibleOpen((v) => !v)}
          onToggleCoop={() => {
            setEnvOpen(false);
            setCoopOpen((v) => !v);
          }}
          onToggleEnv={() => {
            setCoopOpen(false);
            setEnvOpen((v) => !v);
          }}
          onToggleMinimap={() => setShowMinimap((v) => !v)}
          onOpenWorldHub={() => setWorldHubState({ open: true, tab: 'saved' })}
          onSaveWorld={handleSaveWorld}
          onToggleLanguage={handleToggleLanguage}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onMinimapCanvasReady={handleMinimapCanvasReady}
          onMinimapTeleport={handleMinimapTeleport}
        />
      )}

      <InventoryCraftModal
        open={phase === 'playing' && hud.mode === 'survival' && inventoryOpen && !hud.isDead}
        initialStation={inventoryStation}
        lang={lang}
        inventory={hud.inventory}
        equipment={hud.equipment}
        hotbarIndex={hud.hotbarIndex}
        nearWorkbench={hud.nearWorkbench}
        nearFurnace={hud.nearFurnace}
        onClose={() => setInventoryOpen(false)}
        onEquipOrUseSlot={handleEquipOrUseSlot}
        onUnequipArmor={handleUnequipArmor}
        onCraftRecipe={handleCraftRecipe}
      />

      <ChestStorageModal
        open={phase === 'playing' && openChestId !== null && !hud.isDead}
        lang={lang}
        chestStorage={chestStorage}
        inventory={hud.inventory}
        onClose={() => setOpenChestId(null)}
        onDeposit={handleDepositToChest}
        onWithdraw={handleWithdrawFromChest}
        onTakeAll={handleTakeAllFromChest}
      />

      <ProgressionModal
        open={phase === 'playing' && goalsOpen && !hud.isDead}
        lang={lang}
        mode={hud.mode}
        activeDimension={hud.dimension}
        goals={progressionGoals}
        defeatedBosses={hud.defeatedBosses}
        onClose={() => setGoalsOpen(false)}
        onTravelDimension={handleTravelDimension}
      />

      <CruciblePanel
        open={phase === 'playing' && crucibleOpen && !hud.isDead}
        lang={lang}
        discoveredIds={discoveredIds}
        customElements={customElements}
        recipeLog={recipeLog}
        onClose={() => setCrucibleOpen(false)}
        onCombine={handleCombine}
        onPlaceElement={handleSelectElement}
      />

      <CoopPanel
        open={phase === 'playing' && coopOpen}
        lang={lang}
        roomCode={hud.roomCode}
        connection={hud.connection}
        playerName={playerName}
        activeDimension={hud.dimension}
        remotePlayers={hud.remotePlayers}
        chat={chat}
        onClose={() => setCoopOpen(false)}
        onChangePlayerName={handleChangePlayerName}
        onSendChat={handleSendChat}
        onJoinCode={handleJoinRoomCode}
      />

      <EnvPanel
        open={phase === 'playing' && envOpen}
        lang={lang}
        env={hud.env}
        onClose={() => setEnvOpen(false)}
        onSetTime={handleSetTime}
        onSetAutoCycle={handleSetAutoCycle}
        onSetWeather={handleSetWeather}
      />

      <WorldHubModal
        open={worldHubState.open}
        initialTab={worldHubState.tab}
        lang={lang}
        currentWorldId={hud.worldId}
        onClose={() => setWorldHubState((s) => ({ ...s, open: false }))}
        onSelectWorldId={handleSelectWorldId}
        onWorldCreated={handleWorldCreated}
        onJoinRoomCode={handleJoinRoomCode}
      />

      <SandboxPauseModal
        open={phase === 'paused'}
        lang={lang}
        worldName={hud.worldName}
        roomCode={hud.roomCode}
        onResume={handleTogglePause}
        onSave={handleSaveWorld}
        onOpenWorlds={() => setWorldHubState({ open: true, tab: 'saved' })}
        onReturnTitle={handleReturnTitle}
      />

      <SurvivalDeathModal
        open={phase === 'playing' && hud.mode === 'survival' && hud.isDead}
        lang={lang}
        dimension={hud.dimension}
        onRespawn={handleRespawn}
        onReturnTitle={handleReturnTitle}
      />
    </main>
  );
}
