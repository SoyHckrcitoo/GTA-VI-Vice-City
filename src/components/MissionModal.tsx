import React from 'react';
import { Mission } from '../types';
import { sound } from '../game/audio';
import { X, Target, Play, CheckCircle2 } from 'lucide-react';

interface MissionModalProps {
  missions: Mission[];
  activeMission: Mission | null;
  onSelectMission: (mission: Mission) => void;
  onClose: () => void;
}

export const MissionModal: React.FC<MissionModalProps> = ({
  missions,
  activeMission,
  onSelectMission,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#0b101f] border border-white/15 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-amber-400" />
            <h3 className="font-display text-lg font-bold text-white">Vice Contracts</h3>
          </div>
          <button
            type="button"
            aria-label="Close missions"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
          {missions.map((mission) => {
            const isActive = activeMission?.id === mission.id;
            return (
              <div
                key={mission.id}
                className={`p-4 rounded-xl border transition-colors ${
                  isActive
                    ? 'bg-[#1c1328] border-pink-500/60'
                    : 'bg-[#101729] border-white/10'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-mono-hud text-amber-300">
                      <span>{mission.client}</span>
                      <span>·</span>
                      <span>{mission.district}</span>
                      <span>·</span>
                      <span className="text-emerald-400">${mission.reward.toLocaleString()}</span>
                    </div>
                    <h4 className="text-base font-bold text-white flex items-center gap-2">
                      <span>{mission.title}</span>
                      {mission.completed && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">{mission.description}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onSelectMission(mission);
                      onClose();
                    }}
                    className={`px-4 py-2 rounded-xl font-semibold text-xs flex items-center gap-1.5 shrink-0 transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-pink-600 text-white'
                        : 'bg-[#1b2540] hover:bg-[#253257] text-slate-100'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{isActive ? 'Active' : 'Track'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
