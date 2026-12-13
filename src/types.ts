export type CharacterId = 'lucia' | 'jason';

export interface Character {
  id: CharacterId;
  name: string;
  tagline: string;
  avatar: string;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  specialAbility: string;
  accentColor: string;
  stats: {
    driving: number;
    shooting: number;
    stealth: number;
    stamina: number;
  };
}

export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export interface Weapon {
  id: string;
  name: string;
  role: string;
  keyBind: string;
  ammo: number;
  clipSize: number;
  maxAmmo: number;
  damage: number;
  fireRateMs: number;
  range: number;
  spread: number;
  pellets: number;
}

export interface Mission {
  id: string;
  title: string;
  client: string;
  district: string;
  description: string;
  reward: number;
  targetX: number;
  targetZ: number;
  type: 'heist' | 'race' | 'assassination' | 'delivery';
  enemiesToClear: number;
  completed: boolean;
}

export interface RadioStation {
  id: string;
  name: string;
  freq: string;
  genre: string;
  dj: string;
  bpm: number;
  songs: { title: string; artist: string }[];
}

export interface HudSnapshot {
  health: number;
  armor: number;
  cash: number;
  wantedLevel: number;
  isDriving: boolean;
  vehicleName: string;
  vehicleSpeedMph: number;
  nearbyVehicleName: string | null;
  district: string;
  missionProgressText: string;
  ammoInClip: number;
  totalAmmo: number;
  kills: number;
  missionsCompleted: number;
  outcome: 'wasted' | 'completed' | null;
  elapsedSec: number;
}
