import React from 'react';
import { RADIO_STATIONS } from '../game/constants';
import { sound } from '../game/audio';
import { X, Radio as RadioIcon, Music } from 'lucide-react';

interface RadioModalProps {
  activeStationId: string;
  onSelectStation: (stationId: string) => void;
  onClose: () => void;
}

export const RadioModal: React.FC<RadioModalProps> = ({
  activeStationId,
  onSelectStation,
  onClose,
}) => {
  const activeStation = RADIO_STATIONS.find((s) => s.id === activeStationId) || RADIO_STATIONS[0];

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#0b101f] border border-white/15 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <RadioIcon className="w-5 h-5 text-cyan-400" />
            <h3 className="font-display text-lg font-bold text-white">Vice Paradise FM</h3>
          </div>
          <button
            type="button"
            aria-label="Close radio"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-5">
          {RADIO_STATIONS.map((station) => {
            const isSelected = station.id === activeStationId;
            return (
              <button
                key={station.id}
                type="button"
                onClick={() => {
                  sound.playClick();
                  onSelectStation(station.id);
                }}
                className={`p-4 rounded-xl border text-left transition-colors ${
                  isSelected
                    ? 'bg-[#121f36] border-cyan-400 text-white'
                    : 'bg-[#101729] border-white/10 hover:border-white/25 text-slate-300'
                }`}
              >
                <div className="text-xs font-mono-hud text-cyan-300">{station.freq} · {station.genre}</div>
                <div className="font-bold text-sm text-white mt-0.5">{station.name}</div>
                <div className="text-xs text-slate-400 mt-1">Host: {station.dj}</div>
              </button>
            );
          })}
        </div>

        <div className="bg-[#070b15] border border-white/10 rounded-xl p-4 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-cyan-500/15 text-cyan-300 flex items-center justify-center shrink-0">
            <Music className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono-hud text-cyan-300">
              TUNED TO {activeStation.name.toUpperCase()}
            </div>
            <div className="text-sm font-semibold text-white truncate">{activeStation.songs[0].title}</div>
            <div className="text-xs text-slate-400 truncate">{activeStation.songs[0].artist}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
