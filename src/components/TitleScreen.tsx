import React, { useEffect } from 'react';
import { CHARACTERS } from '../game/constants';
import { Character } from '../types';
import { sound } from '../game/audio';
import { Play, Radio, Sparkles } from 'lucide-react';

interface TitleScreenProps {
  selectedCharacter: Character;
  onSelectCharacter: (char: Character) => void;
  onStartGame: () => void;
  onOpenGenie: () => void;
  onOpenRadio: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedCharacter,
  onSelectCharacter,
  onStartGame,
  onOpenGenie,
  onOpenRadio,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        sound.playClick();
        onStartGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStartGame]);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-5 md:p-12 pointer-events-none select-none bg-gradient-to-r from-[#080b14]/92 via-[#080b14]/65 to-transparent">
      {/* Top Row: Minimal Title Lockup + Utility Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 w-full">
        <div className="pointer-events-auto flex items-center gap-3">
          <svg
            viewBox="0 0 64 64"
            className="w-10 h-10 md:w-12 md:h-12 shrink-0"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="viceCrest" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ec4899" />
                <stop offset="100%" stopColor="#06b6d4" />
              </linearGradient>
            </defs>
            <rect x="2" y="2" width="60" height="60" rx="14" fill="#0d1323" stroke="url(#viceCrest)" strokeWidth="2.5" />
            <text
              x="32"
              y="42"
              textAnchor="middle"
              fill="#ffffff"
              fontFamily="Oxanium, sans-serif"
              fontWeight="800"
              fontSize="28"
              letterSpacing="-1"
            >
              VI
            </text>
          </svg>
          <div>
            <h1 className="font-display text-lg md:text-3xl font-extrabold tracking-wide text-white hud-text-shadow whitespace-nowrap">
              VICE PARADISE
            </h1>
            <p className="text-[11px] font-mono-hud text-cyan-300 tracking-wider whitespace-nowrap">
              OPEN-WORLD EDITION
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 md:gap-3">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onOpenRadio();
            }}
            className="flex items-center gap-1.5 px-3 py-2 md:px-4 md:py-2.5 bg-[#0c1222]/90 hover:bg-[#151e36] border border-white/15 rounded-xl text-xs md:text-sm font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            <Radio className="w-4 h-4 text-cyan-400" />
            <span>Radio</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onOpenGenie();
            }}
            className="flex items-center gap-1.5 px-3 py-2 md:px-4 md:py-2.5 bg-[#1b102c]/90 hover:bg-[#2a1744] border border-pink-500/45 rounded-xl text-xs md:text-sm font-semibold text-pink-200 transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4 text-pink-400" />
            <span>Genie 4</span>
          </button>
        </div>
      </div>

      {/* Main Left-Third Focal Column (leaves right 60% clear for 3D Vice Beach flyover) */}
      <div className="pointer-events-auto max-w-lg space-y-6 my-auto">
        <div className="space-y-3">
          <h2 className="font-display text-4xl md:text-6xl font-extrabold tracking-tight leading-[1.02] text-white hud-text-shadow text-balance">
            Rule the Coast of Vice Paradise
          </h2>
          <p className="text-slate-200 text-base leading-relaxed max-w-md hud-text-shadow">
            Explore Ocean Drive, hijack street machines, take down cartel strongholds, and outrun VCPD pursuit squads.
          </p>
        </div>

        {/* Protagonist Selector */}
        <div className="space-y-2.5">
          <div className="text-xs font-mono-hud text-slate-300 tracking-wider">
            SELECT PROTAGONIST
          </div>
          <div className="grid grid-cols-2 gap-3">
            {CHARACTERS.map((char) => {
              const active = char.id === selectedCharacter.id;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onSelectCharacter(char);
                  }}
                  className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
                    active
                      ? 'bg-[#161e35]/95 border-pink-500 text-white shadow-[0_0_24px_rgba(236,72,153,0.28)]'
                      : 'bg-[#0b101d]/85 border-white/10 hover:border-white/25 text-slate-300'
                  }`}
                >
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-800 shrink-0 border border-white/15">
                    <img
                      src={char.avatar}
                      alt={char.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{char.name}</div>
                    <div className="text-xs text-slate-400 truncate">{char.specialAbility}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary Play CTA */}
        <div className="pt-1 flex items-center gap-4">
          <button
            type="button"
            data-start="true"
            onClick={() => {
              sound.playClick();
              onStartGame();
            }}
            className="px-8 py-4 bg-pink-600 hover:bg-pink-500 active:scale-[0.99] text-white font-display font-bold text-base tracking-wide rounded-xl shadow-[0_8px_30px_rgba(219,39,119,0.45)] flex items-center gap-3 transition-all whitespace-nowrap shrink-0"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Play Vice Paradise</span>
          </button>
          <span className="text-xs font-mono-hud text-slate-300 hidden sm:inline">
            Press Enter or Space
          </span>
        </div>
      </div>

      {/* Bottom Control Hint Line */}
      <div className="text-xs font-mono-hud text-slate-300/90 hud-text-shadow">
        WASD Move &amp; Drive · F Enter or Exit Car · Click or J Shoot · R Reload · Esc Pause
      </div>
    </div>
  );
};
