import React from 'react';
import { Weapon } from '../types';
import { sound } from '../game/audio';
import { X, Crosshair } from 'lucide-react';

interface WeaponWheelModalProps {
  weapons: Weapon[];
  currentWeaponId: string;
  onSelectWeapon: (weapon: Weapon) => void;
  onClose: () => void;
}

export const WeaponWheelModal: React.FC<WeaponWheelModalProps> = ({
  weapons,
  currentWeaponId,
  onSelectWeapon,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#0b101f] border border-white/15 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Crosshair className="w-5 h-5 text-pink-400" />
            <h3 className="font-display text-lg font-bold text-white">Weapon Arsenal</h3>
          </div>
          <button
            type="button"
            aria-label="Close weapons"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2.5">
          {weapons.map((weapon) => {
            const isSelected = weapon.id === currentWeaponId;
            return (
              <button
                key={weapon.id}
                type="button"
                onClick={() => {
                  sound.playClick();
                  onSelectWeapon(weapon);
                  onClose();
                }}
                className={`w-full flex items-center justify-between p-4 rounded-xl border text-left transition-colors ${
                  isSelected
                    ? 'bg-[#1a1330] border-pink-500 text-white'
                    : 'bg-[#101729] border-white/10 hover:border-white/25 text-slate-300'
                }`}
              >
                <div>
                  <div className="font-semibold text-sm text-white">
                    [{weapon.keyBind}] {weapon.name}
                  </div>
                  <div className="text-xs text-slate-400">
                    {weapon.role} · Damage {weapon.damage * weapon.pellets}
                  </div>
                </div>
                <div className="text-right font-mono-hud">
                  <div className="text-sm font-bold text-cyan-300">
                    {weapon.ammo} / {weapon.maxAmmo}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {isSelected ? 'EQUIPPED' : 'EQUIP'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
