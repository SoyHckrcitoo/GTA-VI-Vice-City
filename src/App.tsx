import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Character, GameState, HudSnapshot, Mission, Weapon } from './types';
import { CHARACTERS, INITIAL_MISSIONS, INITIAL_WEAPONS } from './game/constants';
import { sound } from './game/audio';
import { ViceWorld3D } from './components/ViceWorld3D';
import { TitleScreen } from './components/TitleScreen';
import { HUD } from './components/HUD';
import { PauseModal } from './components/PauseModal';
import { GameOverModal } from './components/GameOverModal';
import { PhoneModal } from './components/PhoneModal';
import { WeaponWheelModal } from './components/WeaponWheelModal';
import { RadioModal } from './components/RadioModal';
import { MissionModal } from './components/MissionModal';
import { GeniePortalModal } from './components/GeniePortalModal';

const INITIAL_HUD: HudSnapshot = {
  health: 100,
  armor: 60,
  cash: 250000,
  wantedLevel: 0,
  isDriving: false,
  vehicleName: '',
  vehicleSpeedMph: 0,
  nearbyVehicleName: null,
  district: 'Ocean Drive',
  missionProgressText: 'Ocean Beach Vault',
  ammoInClip: 18,
  totalAmmo: 180,
  kills: 0,
  missionsCompleted: 0,
  outcome: null,
  elapsedSec: 0,
};

export default function App() {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [gameState, setGameState] = useState<GameState>(autostart ? 'playing' : 'title');
  const [character, setCharacter] = useState<Character>(CHARACTERS[0]);
  const [weapons, setWeapons] = useState<Weapon[]>(() => INITIAL_WEAPONS.map((w) => ({ ...w })));
  const [currentWeaponId, setCurrentWeaponId] = useState<string>(INITIAL_WEAPONS[0].id);
  const [missions, setMissions] = useState<Mission[]>(() => INITIAL_MISSIONS.map((m) => ({ ...m })));
  const [activeMissionId, setActiveMissionId] = useState<string | null>(INITIAL_MISSIONS[0].id);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [gameOverSnapshot, setGameOverSnapshot] = useState<HudSnapshot | null>(null);
  const [muted, setMuted] = useState(false);
  const [activeStationId, setActiveStationId] = useState('off');
  const [toastText, setToastText] = useState<string | null>(null);
  const [spawnRideNonce, setSpawnRideNonce] = useState(0);
  const [resetRunNonce, setResetRunNonce] = useState(0);

  // Modals
  const [isPhoneOpen, setIsPhoneOpen] = useState(false);
  const [isWeaponsOpen, setIsWeaponsOpen] = useState(false);
  const [isRadioOpen, setIsRadioOpen] = useState(false);
  const [isMissionsOpen, setIsMissionsOpen] = useState(false);
  const [isGenieOpen, setIsGenieOpen] = useState(false);

  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const currentWeapon = weapons.find((w) => w.id === currentWeaponId) || weapons[0];
  const activeMission = missions.find((m) => m.id === activeMissionId) || null;

  const notify = useCallback((msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastText(null), 3500);
  }, []);

  // Mirror game state to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = gameState;
    if (gameState !== 'playing') {
      sound.stopRadio();
    } else if (activeStationId !== 'off' && !muted) {
      sound.startRadio(activeStationId);
    }
  }, [gameState, activeStationId, muted]);

  const handleStartGame = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setGameOverSnapshot(null);
    setGameState('playing');
  }, []);

  const handleRestartSession = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setWeapons(INITIAL_WEAPONS.map((w) => ({ ...w })));
    setMissions(INITIAL_MISSIONS.map((m) => ({ ...m })));
    setActiveMissionId(INITIAL_MISSIONS[0].id);
    setGameOverSnapshot(null);
    setResetRunNonce((n) => n + 1);
    setGameState('playing');
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      sound.setMuted(next);
      return next;
    });
  }, []);

  // Global keyboard shortcuts (Esc/P Pause, M Mute, 1-4 Weapons)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (isPhoneOpen || isWeaponsOpen || isRadioOpen || isMissionsOpen || isGenieOpen) {
          setIsPhoneOpen(false);
          setIsWeaponsOpen(false);
          setIsRadioOpen(false);
          setIsMissionsOpen(false);
          setIsGenieOpen(false);
          return;
        }
        setGameState((prev) => (prev === 'playing' ? 'paused' : prev === 'paused' ? 'playing' : prev));
      } else if (e.code === 'KeyM' && gameState === 'playing') {
        handleToggleMute();
      } else if (gameState === 'playing') {
        const idx = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
        if (idx >= 0 && weapons[idx]) {
          setCurrentWeaponId(weapons[idx].id);
          sound.playClick();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, handleToggleMute, isGenieOpen, isMissionsOpen, isPhoneOpen, isRadioOpen, isWeaponsOpen, weapons]);

  const handleMissionComplete = useCallback(
    (completedMission: Mission) => {
      notify(`Mission Complete: ${completedMission.title} (+$${completedMission.reward.toLocaleString()})`);
      setMissions((prev) => {
        const updated = prev.map((m) => (m.id === completedMission.id ? { ...m, completed: true } : m));
        const nextOpen = updated.find((m) => !m.completed);
        setActiveMissionId(nextOpen ? nextOpen.id : null);
        return updated;
      });
    },
    [notify],
  );

  const handleWeaponAmmoChange = useCallback((weaponId: string, ammo: number, maxAmmo: number) => {
    setWeapons((prev) =>
      prev.map((w) => (w.id === weaponId ? { ...w, ammo, maxAmmo } : w)),
    );
  }, []);

  const handleSelectStation = useCallback(
    (stationId: string) => {
      setActiveStationId(stationId);
      if (stationId === 'off') {
        sound.stopRadio();
        notify('Radio turned off');
      } else {
        sound.startRadio(stationId);
        notify('Radio station tuned');
      }
    },
    [notify],
  );

  return (
    <div className="relative w-full h-screen bg-[#080b14] text-white overflow-hidden">
      {/* Persistent 3D Open World Viewport */}
      <ViceWorld3D
        gameState={gameState}
        character={character}
        currentWeapon={currentWeapon}
        activeMission={activeMission}
        spawnRideNonce={spawnRideNonce}
        resetRunNonce={resetRunNonce}
        minimapCanvasRef={minimapCanvasRef}
        onHudUpdate={setHud}
        onMissionComplete={handleMissionComplete}
        onGameOver={(finalSnap) => {
          setGameOverSnapshot(finalSnap);
          setGameState('gameover');
        }}
        onWeaponAmmoChange={handleWeaponAmmoChange}
      />

      {gameState === 'title' && (
        <TitleScreen
          selectedCharacter={character}
          onSelectCharacter={setCharacter}
          onStartGame={handleStartGame}
          onOpenGenie={() => setIsGenieOpen(true)}
          onOpenRadio={() => setIsRadioOpen(true)}
        />
      )}

      {gameState === 'playing' && (
        <HUD
          character={character}
          hud={hud}
          currentWeapon={currentWeapon}
          activeMission={activeMission}
          muted={muted}
          toastText={toastText}
          minimapCanvasRef={minimapCanvasRef}
          onToggleMute={handleToggleMute}
          onOpenPhone={() => setIsPhoneOpen(true)}
          onOpenWeapons={() => setIsWeaponsOpen(true)}
          onOpenRadio={() => setIsRadioOpen(true)}
          onOpenGenie={() => setIsGenieOpen(true)}
          onOpenMissions={() => setIsMissionsOpen(true)}
          onPause={() => setGameState('paused')}
        />
      )}

      {gameState === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={() => setGameState('playing')}
          onRestart={handleRestartSession}
          onReturnTitle={() => setGameState('title')}
        />
      )}

      {gameState === 'gameover' && gameOverSnapshot && (
        <GameOverModal
          snapshot={gameOverSnapshot}
          onRetry={handleRestartSession}
          onReturnTitle={() => setGameState('title')}
        />
      )}

      {isPhoneOpen && (
        <PhoneModal
          character={character}
          district={hud.district}
          onSelectCharacter={setCharacter}
          onSpawnRide={() => setSpawnRideNonce((n) => n + 1)}
          onOpenMissions={() => setIsMissionsOpen(true)}
          onOpenGenie={() => setIsGenieOpen(true)}
          onNotify={notify}
          onClose={() => setIsPhoneOpen(false)}
        />
      )}

      {isWeaponsOpen && (
        <WeaponWheelModal
          weapons={weapons}
          currentWeaponId={currentWeapon.id}
          onSelectWeapon={(w) => setCurrentWeaponId(w.id)}
          onClose={() => setIsWeaponsOpen(false)}
        />
      )}

      {isRadioOpen && (
        <RadioModal
          activeStationId={activeStationId}
          onSelectStation={handleSelectStation}
          onClose={() => setIsRadioOpen(false)}
        />
      )}

      {isMissionsOpen && (
        <MissionModal
          missions={missions}
          activeMission={activeMission}
          onSelectMission={(m) => {
            setActiveMissionId(m.id);
            notify(`Tracking: ${m.title}`);
          }}
          onClose={() => setIsMissionsOpen(false)}
        />
      )}

      {isGenieOpen && <GeniePortalModal onClose={() => setIsGenieOpen(false)} />}
    </div>
  );
}
