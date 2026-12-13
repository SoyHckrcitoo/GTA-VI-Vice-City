import React from 'react';
import { HudSnapshot } from '../types';
import { sound } from '../game/audio';
import { RotateCcw, Home } from 'lucide-react';

interface GameOverModalProps {
  snapshot: HudSnapshot;
  onRetry: () => void;
  onReturnTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  snapshot,
  onRetry,
  onReturnTitle,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-[#050811]/90 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#0b101f] border border-rose-500/40 rounded-2xl p-6 shadow-2xl space-y-6">
        <div>
          <div className="text-xs font-mono-hud text-rose-400 tracking-wider">CRITICAL STATUS</div>
          <h2 className="font-display text-4xl font-extrabold text-rose-500 mt-1">WASTED</h2>
          <p className="text-sm text-slate-300 mt-2">
            Hospital discharge ready in {snapshot.district}. Your weapons and cash remain ready for another run.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 bg-[#070a14] border border-white/10 rounded-xl p-4">
          <div>
            <div className="text-[11px] font-mono-hud text-slate-400">CASH</div>
            <div className="text-base font-bold text-emerald-400 font-mono-hud">${snapshot.cash.toLocaleString()}</div>
          </div>
          <div>
            <div className="text-[11px] font-mono-hud text-slate-400">MISSIONS</div>
            <div className="text-base font-bold text-white font-mono-hud">{snapshot.missionsCompleted}</div>
          </div>
          <div>
            <div className="text-[11px] font-mono-hud text-slate-400">TIME</div>
            <div className="text-base font-bold text-cyan-300 font-mono-hud">{Math.round(snapshot.elapsedSec)}s</div>
          </div>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            data-start="true"
            onClick={() => {
              sound.playClick();
              onRetry();
            }}
            className="w-full py-3.5 bg-pink-600 hover:bg-pink-500 rounded-xl font-display font-bold text-white flex items-center justify-center gap-2 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Try Again</span>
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
