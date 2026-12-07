import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { WAVES, WORLD_HEIGHT, WORLD_WIDTH } from '../game/constants';
import { OasisGameEngine } from '../game/engine';
import type {
  DifficultyId,
  EnemyArchetype,
  HudSnapshot,
  RunSnapshot,
  SandboxTool,
  WorldId,
} from '../game/types';
import { pickText, UI_STRINGS, type Language } from '../i18n/translations';
import { GameHud } from './GameHud';
import { SandboxPanel } from './SandboxPanel';
import { StatusModals } from './StatusModals';
import { TitleScreen } from './TitleScreen';

interface ClassicArenaViewProps {
  lang: Language;
  onExitClassic: () => void;
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  hp: 5,
  maxHp: 5,
  shieldCharges: 0,
  score: 0,
  bestScore: 0,
  combo: 1,
  wave: 1,
  totalWaves: WAVES.length,
  worldId: 'oasis',
  worldName: 'فناء الواحة',
  worldWave: 1,
  enemiesRemaining: 0,
  bossActive: false,
  bossName: 'سلطان العاصفة',
  bossHp: 0,
  bossMaxHp: 560,
  muted: false,
  weapon: 'bow',
  difficulty: 'normal',
  speedBuffActive: false,
  magnetBuffActive: false,
  waveEvent: 'none',
  waveEventLabel: '',
  upgradeChoices: [],
  waveBannerText: '',
  waveBannerTimer: 0,
  sandbox: {
    active: false,
    tool: 'play',
    selectedEnemy: 'stalker',
    godMode: false,
    timeScale: 1,
    freezeEnemies: false,
    activeUpgradeIds: [],
    customPillarCount: 0,
  },
  recentAchievement: null,
};

export const ClassicArenaView: React.FC<ClassicArenaViewProps> = ({ lang, onExitClassic }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<OasisGameEngine | null>(null);
  const dashBarRef = useRef<HTMLDivElement | null>(null);
  const cleaveBarRef = useRef<HTMLDivElement | null>(null);
  const bossGhostRef = useRef<HTMLDivElement | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [runSnapshot, setRunSnapshot] = useState<RunSnapshot | null>(null);
  const [showAchievements, setShowAchievements] = useState(false);
  const [unlockedAchievements, setUnlockedAchievements] = useState<string[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new OasisGameEngine(canvas, {
      onHudChange: (nextHud) => setHud(nextHud),
      onRunEnd: (snapshot) => setRunSnapshot(snapshot),
      onAchievementsChange: (ids) => setUnlockedAchievements(ids),
      onFastMeters: (dashRatio, cleaveRatio, bossGhostRatio) => {
        if (dashBarRef.current) dashBarRef.current.style.transform = `scaleX(${dashRatio.toFixed(3)})`;
        if (cleaveBarRef.current) cleaveBarRef.current.style.transform = `scaleX(${cleaveRatio.toFixed(3)})`;
        if (bossGhostRef.current) bossGhostRef.current.style.transform = `scaleX(${bossGhostRatio.toFixed(3)})`;
      },
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    setRunSnapshot(null);
    setShowAchievements(false);
    engineRef.current?.startNewGame();
  }, []);

  const handleStartSandbox = useCallback(() => {
    setRunSnapshot(null);
    setShowAchievements(false);
    engineRef.current?.startSandbox();
  }, []);

  const handleChangeDifficulty = useCallback((d: DifficultyId) => engineRef.current?.setDifficulty(d), []);
  const handleTogglePause = useCallback(() => engineRef.current?.togglePause(), []);
  const handleToggleMute = useCallback(() => engineRef.current?.toggleMute(), []);
  const handleReturnTitle = useCallback(() => {
    setRunSnapshot(null);
    engineRef.current?.returnToTitle();
  }, []);
  const handleSelectUpgrade = useCallback((id: string) => engineRef.current?.selectUpgrade(id), []);
  const handleCycleWeapon = useCallback(() => engineRef.current?.cycleWeapon(), []);
  const handleVirtualMove = useCallback((dx: number, dy: number) => engineRef.current?.setVirtualMove(dx, dy), []);
  const handleVirtualFire = useCallback((active: boolean) => engineRef.current?.setVirtualFire(active), []);
  const handleTriggerDash = useCallback(() => engineRef.current?.triggerDash(), []);
  const handleTriggerCleave = useCallback(() => engineRef.current?.triggerCleave(), []);
  const handleSandboxWorld = useCallback((wid: WorldId) => engineRef.current?.setSandboxWorld(wid), []);
  const handleSandboxTool = useCallback((tool: SandboxTool) => engineRef.current?.setSandboxTool(tool), []);
  const handleSandboxEnemy = useCallback((arch: EnemyArchetype) => engineRef.current?.setSandboxSelectedEnemy(arch), []);
  const handleSandboxQuickSpawn = useCallback((arch: EnemyArchetype) => {
    const angle = Math.random() * Math.PI * 2;
    engineRef.current?.spawnSandboxEnemyAt(
      arch,
      WORLD_WIDTH * 0.5 + Math.cos(angle) * 210,
      WORLD_HEIGHT * 0.5 + Math.sin(angle) * 150,
    );
  }, []);
  const handleSandboxGodMode = useCallback((on: boolean) => engineRef.current?.setSandboxGodMode(on), []);
  const handleSandboxTimeScale = useCallback((scale: number) => engineRef.current?.setSandboxTimeScale(scale), []);
  const handleSandboxFreeze = useCallback((frozen: boolean) => engineRef.current?.setSandboxFreezeEnemies(frozen), []);
  const handleSandboxToggleUpgrade = useCallback((id: string) => engineRef.current?.toggleSandboxUpgrade(id), []);
  const handleSandboxClearEnemies = useCallback(() => engineRef.current?.clearSandboxEnemies(), []);
  const handleSandboxClearPillars = useCallback(() => engineRef.current?.clearCustomPillars(), []);

  return (
    <div dir="rtl" className="relative w-screen h-screen overflow-hidden bg-[#1C1612]">
      <div className="fixed inset-0 z-0">
        <canvas ref={canvasRef} className="block w-full h-full cursor-crosshair" />
      </div>

      {/* Exit back to Aetherloom Sandbox */}
      <button
        type="button"
        onClick={onExitClassic}
        className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#141A17]/95 border border-[#D4A455]/60 text-xs font-bold text-[#FDE68A] hover:border-[#FDE68A] cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{pickText(UI_STRINGS.returnToSandbox, lang)}</span>
      </button>

      {hud.phase === 'title' && (
        <TitleScreen
          bestScore={hud.bestScore}
          muted={hud.muted}
          difficulty={hud.difficulty}
          unlockedAchievementsCount={unlockedAchievements.length}
          onStart={handleStart}
          onStartSandbox={handleStartSandbox}
          onChangeDifficulty={handleChangeDifficulty}
          onOpenAchievements={() => setShowAchievements(true)}
          onToggleMute={handleToggleMute}
        />
      )}

      {hud.phase !== 'title' && (
        <GameHud
          hud={hud}
          dashBarRef={dashBarRef}
          cleaveBarRef={cleaveBarRef}
          bossGhostRef={bossGhostRef}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onRestart={hud.sandbox.active ? handleStartSandbox : handleStart}
          onCycleWeapon={handleCycleWeapon}
          onVirtualMove={handleVirtualMove}
          onVirtualFire={handleVirtualFire}
          onTriggerDash={handleTriggerDash}
          onTriggerCleave={handleTriggerCleave}
        />
      )}

      {hud.phase === 'playing' && hud.sandbox.active && (
        <SandboxPanel
          sandbox={hud.sandbox}
          worldId={hud.worldId}
          onSelectWorld={handleSandboxWorld}
          onSelectTool={handleSandboxTool}
          onSelectEnemy={handleSandboxEnemy}
          onQuickSpawn={handleSandboxQuickSpawn}
          onToggleGodMode={handleSandboxGodMode}
          onChangeTimeScale={handleSandboxTimeScale}
          onToggleFreeze={handleSandboxFreeze}
          onToggleUpgrade={handleSandboxToggleUpgrade}
          onClearEnemies={handleSandboxClearEnemies}
          onClearPillars={handleSandboxClearPillars}
        />
      )}

      <StatusModals
        phase={hud.phase}
        wave={hud.wave}
        upgradeChoices={hud.upgradeChoices}
        runSnapshot={runSnapshot}
        showAchievements={showAchievements}
        unlockedAchievementIds={unlockedAchievements}
        onCloseAchievements={() => setShowAchievements(false)}
        onResume={handleTogglePause}
        onRestart={hud.sandbox.active ? handleStartSandbox : handleStart}
        onReturnTitle={handleReturnTitle}
        onSelectUpgrade={handleSelectUpgrade}
      />
    </div>
  );
};
