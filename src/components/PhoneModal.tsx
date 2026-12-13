import React, { useState } from 'react';
import { sound } from '../game/audio';
import { X, Sparkles, Target, Car, Users, Phone } from 'lucide-react';
import { Character } from '../types';
import { CHARACTERS } from '../game/constants';

interface PhoneModalProps {
  character: Character;
  district: string;
  onSelectCharacter: (char: Character) => void;
  onSpawnRide: () => void;
  onOpenMissions: () => void;
  onOpenGenie: () => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const PhoneModal: React.FC<PhoneModalProps> = ({
  character,
  district,
  onSelectCharacter,
  onSpawnRide,
  onOpenMissions,
  onOpenGenie,
  onNotify,
  onClose,
}) => {
  const [activeApp, setActiveApp] = useState<'home' | 'contacts'>('home');
  const [callMessage, setCallMessage] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="relative w-full max-w-sm h-[580px] bg-[#090e1a] border-4 border-slate-800 rounded-[2.5rem] shadow-2xl flex flex-col overflow-hidden">
        <div className="pt-5 px-6 pb-3 bg-[#0e1526] border-b border-white/10 flex items-center justify-between">
          <div className="text-xs font-mono-hud text-cyan-300">VICE OS · {district}</div>
          <button
            type="button"
            aria-label="Close phone"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 p-5 overflow-y-auto space-y-5">
          {activeApp === 'home' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onOpenMissions();
                    onClose();
                  }}
                  className="flex flex-col items-center gap-2 p-4 bg-[#11192d] hover:bg-[#192440] border border-white/10 rounded-2xl transition-colors"
                >
                  <Target className="w-6 h-6 text-amber-400" />
                  <span className="text-xs font-semibold text-white">Contracts</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onSpawnRide();
                    onNotify('Cheetah Neon delivered nearby');
                    onClose();
                  }}
                  className="flex flex-col items-center gap-2 p-4 bg-[#11192d] hover:bg-[#192440] border border-white/10 rounded-2xl transition-colors"
                >
                  <Car className="w-6 h-6 text-cyan-400" />
                  <span className="text-xs font-semibold text-white">Call Ride</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setActiveApp('contacts');
                  }}
                  className="flex flex-col items-center gap-2 p-4 bg-[#11192d] hover:bg-[#192440] border border-white/10 rounded-2xl transition-colors"
                >
                  <Users className="w-6 h-6 text-emerald-400" />
                  <span className="text-xs font-semibold text-white">Contacts</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onOpenGenie();
                    onClose();
                  }}
                  className="flex flex-col items-center gap-2 p-4 bg-[#1a1130] hover:bg-[#241842] border border-pink-500/35 rounded-2xl transition-colors"
                >
                  <Sparkles className="w-6 h-6 text-pink-400" />
                  <span className="text-xs font-semibold text-pink-200">Genie 4 AI</span>
                </button>
              </div>

              <div className="bg-[#0e1526] border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="text-xs font-mono-hud text-slate-400">SWITCH PROTAGONIST</div>
                <div className="grid grid-cols-2 gap-2">
                  {CHARACTERS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        onSelectCharacter(c);
                        onNotify(`Switched to ${c.name}`);
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                        character.id === c.id
                          ? 'bg-pink-600 border-pink-400 text-white'
                          : 'bg-[#131b2e] border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      {c.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Contacts</h3>
                <button
                  type="button"
                  onClick={() => {
                    setCallMessage(null);
                    setActiveApp('home');
                  }}
                  className="text-xs font-mono-hud text-cyan-300"
                >
                  Back
                </button>
              </div>

              {callMessage && (
                <div className="p-3 bg-emerald-950/60 border border-emerald-500/40 rounded-xl text-xs text-emerald-200">
                  {callMessage}
                </div>
              )}

              {[
                { name: 'Lester V.', role: 'Heist Coordinator', reply: 'Vault payout is waiting in Ocean Drive.' },
                { name: 'Speedy Pete', role: 'Marina Racing', reply: 'Head north to Vice Harbor for the sprint.' },
                { name: 'Colonel Cortez', role: 'Syndicate Contact', reply: 'Watch the rooftops in Downtown.' },
                { name: 'Sofia V.', role: 'Safehouse Fence', reply: 'Bring the ledger straight to Midtown.' },
              ].map((contact) => (
                <div
                  key={contact.name}
                  className="p-3 bg-[#11192d] border border-white/10 rounded-xl flex items-center justify-between"
                >
                  <div>
                    <div className="font-semibold text-sm text-white">{contact.name}</div>
                    <div className="text-xs text-slate-400">{contact.role}</div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Call ${contact.name}`}
                    onClick={() => {
                      sound.playClick();
                      setCallMessage(`${contact.name}: "${contact.reply}"`);
                    }}
                    className="p-2 bg-emerald-600/25 hover:bg-emerald-600/40 text-emerald-300 rounded-lg"
                  >
                    <Phone className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
