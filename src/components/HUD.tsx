import React from 'react';
import { Character, HudSnapshot, Mission, Weapon } from '../types';
import { sound } from '../game/audio';
import {
  Crosshair,
  Pause,
  Radio,
  Smartphone,
  Sparkles,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface HUDProps {
  character: Character;
  hud: HudSnapshot;
  currentWeapon: Weapon;
  activeMission: Mission | null;
  muted: boolean;
  toastText: string | null;
  minimapCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  onToggleMute: () => void;
  onOpenPhone: () => void;
  onOpenWeapons: () => void;
  onOpenRadio: () => void;
  onOpenGenie: () => void;
  onOpenMissions: () => void;
  onPause: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  character,
  hud,
  currentWeapon,
  activeMission,
  muted,
  toastText,
  minimapCanvasRef,
  onToggleMute,
  onOpenPhone,
  onOpenWeapons,
  onOpenRadio,
  onOpenGenie,
  onOpenMissions,
  onPause,
}) => {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 md:p-6 select-none">
      {/* Peripheral critical low-HP border */}
      {hud.health > 0 && hud.health <= 30 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none border-[6px] border-rose-600/50 shadow-[inset_0_0_80px_rgba(225,29,72,0.45)]"
        />
      )}

      {/* Top Row: Live Radar Minimap (Left) & Cash / Wanted / Utility (Right) */}
      <div className="flex items-start justify-between w-full gap-4">
        {/* Top-Left Live Radar Minimap */}
        <div className="bg-[#090e1a]/90 border border-white/15 rounded-2xl p-2.5 shadow-2xl w-44">
          <div className="flex items-center justify-between text-[11px] font-mono-hud text-cyan-300 mb-1.5 px-1">
            <span className="truncate">{hud.district}</span>
            <span>{hud.isDriving ? `${hud.vehicleSpeedMph} MPH` : 'FOOT'}</span>
          </div>
          <canvas
            ref={minimapCanvasRef}
            width={156}
            height={140}
            className="w-full h-[132px] rounded-xl border border-white/10 block bg-[#060912]"
          />
          <div className="mt-1.5 text-[10px] font-mono-hud text-slate-300 truncate px-1">
            {hud.isDriving ? hud.vehicleName : 'F: Enter Vehicle'}
          </div>
        </div>

        {/* Top-Right Cash, Wanted Stars, Utility Buttons & Active Mission */}
        <div className="flex flex-col items-end gap-2.5">
          <div className="flex items-center gap-3">
            <div className="bg-[#090e1a]/90 border border-white/15 px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-4">
              <div>
                <div className="text-[10px] font-mono-hud text-slate-400">CASH</div>
                <div className="text-xl font-bold text-emerald-400 font-mono-hud">
                  ${hud.cash.toLocaleString()}
                </div>
              </div>
              <div className="h-7 w-px bg-white/10" />
              <div aria-label={`Wanted level ${hud.wantedLevel} of 5`} className="flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <span
                    key={star}
                    className={`text-base ${
                      star <= hud.wantedLevel ? 'text-amber-400' : 'text-slate-700'
                    }`}
                  >
                    ★
                  </span>
                ))}
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                aria-label={muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
                className="w-10 h-10 bg-[#090e1a]/90 hover:bg-[#151e35] border border-white/15 rounded-xl flex items-center justify-center text-slate-200 transition-colors"
              >
                {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  sound.playClick();
                  onPause();
                }}
                aria-label="Pause game (P or Esc)"
                className="w-10 h-10 bg-[#090e1a]/90 hover:bg-[#151e35] border border-white/15 rounded-xl flex items-center justify-center text-slate-200 transition-colors"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>

          {activeMission && (
            <div className="bg-[#120b20]/90 border border-pink-500/40 px-4 py-2.5 rounded-xl shadow-xl max-w-xs text-right">
              <div className="text-[11px] font-mono-hud text-pink-300">
                OBJECTIVE · ${activeMission.reward.toLocaleString()}
              </div>
              <div className="text-sm font-semibold text-white truncate">
                {hud.missionProgressText}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Exact Center Reticle + Context Prompts */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center">
        <svg viewBox="0 0 24 24" className="w-6 h-6 opacity-75" aria-hidden="true">
          <circle cx="12" cy="12" r="2" fill="#22d3ee" />
          <path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke="#22d3ee" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </div>

      {/* Vehicle Proximity or Mission Toast */}
      <div className="flex flex-col items-center gap-2 pointer-events-none">
        {toastText && (
          <div className="px-5 py-2.5 bg-[#0d1527]/95 border border-emerald-400/50 rounded-xl text-sm font-semibold text-emerald-300 shadow-2xl">
            {toastText}
          </div>
        )}
        {hud.nearbyVehicleName && !hud.isDriving && (
          <div className="px-4 py-2 bg-[#090e1a]/90 border border-cyan-400/45 rounded-xl text-xs font-mono-hud text-cyan-200">
            Press F to drive {hud.nearbyVehicleName}
          </div>
        )}
      </div>

      {/* Bottom Row: Vitality & Weapon (Left) + Action Dock (Right) */}
      <div className="flex items-end justify-between w-full gap-4">
        <div className="flex items-end gap-3">
          {/* Health & Armor */}
          <div className="bg-[#090e1a]/90 border border-white/15 p-3.5 rounded-xl shadow-2xl w-56 space-y-2.5">
            <div>
              <div className="flex items-center justify-between text-xs font-mono-hud mb-1">
                <span className="text-slate-200 font-semibold truncate">{character.name}</span>
                <span className="text-emerald-400 font-bold">{hud.health} HP</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-150"
                  style={{ width: `${Math.max(0, Math.min(100, (hud.health / character.maxHealth) * 100))}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-mono-hud mb-1">
                <span className="text-slate-400">ARMOR</span>
                <span className="text-cyan-400 font-bold">{hud.armor}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-cyan-400 transition-all duration-150"
                  style={{ width: `${Math.max(0, Math.min(100, hud.armor))}%` }}
                />
              </div>
            </div>
          </div>

          {/* Weapon Readout */}
          <div className="bg-[#090e1a]/90 border border-white/15 px-4 py-3 rounded-xl shadow-2xl hidden sm:block">
            <div className="text-[10px] font-mono-hud text-slate-400">
              [{currentWeapon.keyBind}] {currentWeapon.role}
            </div>
            <div className="flex items-baseline gap-3">
              <span className="text-sm font-bold text-white whitespace-nowrap">{currentWeapon.name}</span>
              <span className="text-base font-bold text-cyan-300 font-mono-hud">
                {hud.ammoInClip}/{hud.totalAmmo}
              </span>
            </div>
          </div>
        </div>

        {/* Bottom-Right Dock */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              sound.playClick();
              onOpenPhone();
            }}
            aria-label="Smartphone"
            className="p-3 bg-[#090e1a]/90 hover:bg-[#16203a] border border-white/15 rounded-xl text-cyan-300 transition-colors"
          >
            <Smartphone className="w-5 h-5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              sound.playClick();
              onOpenWeapons();
            }}
            aria-label="Weapons"
            className="p-3 bg-[#090e1a]/90 hover:bg-[#16203a] border border-white/15 rounded-xl text-pink-400 transition-colors"
          >
            <Crosshair className="w-5 h-5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              sound.playClick();
              onOpenRadio();
            }}
            aria-label="Radio Stations"
            className="p-3 bg-[#090e1a]/90 hover:bg-[#16203a] border border-white/15 rounded-xl text-emerald-400 transition-colors"
          >
            <Radio className="w-5 h-5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              sound.playClick();
              onOpenMissions();
            }}
            aria-label="Missions"
            className="p-3 bg-[#090e1a]/90 hover:bg-[#16203a] border border-white/15 rounded-xl text-amber-400 transition-colors"
          >
            <Target className="w-5 h-5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              sound.playClick();
              onOpenGenie();
            }}
            aria-label="Genie 4 AI World"
            className="p-3 bg-[#1d1030]/95 hover:bg-[#2a1746] border border-pink-500/45 rounded-xl text-pink-300 transition-colors"
          >
            <Sparkles className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
