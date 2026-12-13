import React from 'react';
import { HudSnapshot } from '../types';
import { sound } from '../game/audio';
import { Play, RotateCcw, Home } from 'lucide-react';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onRestart,
  onReturnTitle,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-[#050811]/85 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#0b101f] border border-white/15 rounded-2xl p-6 shadow-2xl space-y-6">
        <div>
          <div className="text-xs font-mono-hud text-cyan-300 tracking-wider">GAME PAUSED</div>
          <h2 className="font-display text-3xl font-extrabold text-white mt-1">Vice Paradise</h2>
        </div>

        <div className="grid grid-cols-3 gap-3 bg-[#070a14] border border-white/10 rounded-xl p-4">
          <div>
            <div className="text-[11px] font-mono-hud text-slate-400">CASH</div>
            <div className="text-base font-bold text-emerald-400 font-mono-hud">${hud.cash.toLocaleString()}</div>
          </div>
          <div>
            <div className="text-[11px] font-mono-hud text-slate-400">MISSIONS</div>
            <div className="text-base font-bold text-white font-mono-hud">{hud.missionsCompleted}</div>
          </div>
          <div>
            <div className="text-[11px] font-mono-hud text-slate-400">KILLS</div>
            <div className="text-base font-bold text-pink-400 font-mono-hud">{hud.kills}</div>
          </div>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onResume();
            }}
            className="w-full py-3.5 bg-pink-600 hover:bg-pink-500 rounded-xl font-display font-bold text-white flex items-center justify-center gap-2 transition-colors"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Resume Game</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onRestart();
            }}
            className="w-full py-3 bg-[#151e35] hover:bg-[#1d2947] border border-white/10 rounded-xl font-semibold text-sm text-slate-100 flex items-center justify-center gap-2 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart Session</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onReturnTitle();
            }}
            className="w-full py-3 bg-transparent hover:bg-white/5 border border-white/10 rounded-xl font-semibold text-sm text-slate-300 flex items-center justify-center gap-2 transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
