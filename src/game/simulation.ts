export interface BuildingCollider {
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
  style: 'artdeco' | 'skyscraper' | 'hotel' | 'plaza';
  colorHex: number;
  neonHex: number;
}

export const WORLD_BOUNDS = {
  minX: -110,
  maxX: 106, // Beach shore stops before ocean
  minZ: -110,
  maxZ: 110,
};

export const ROAD_XS = [-64, 0, 64];
export const ROAD_ZS = [-64, 0, 64];
export const ROAD_HALF_WIDTH = 7;

// City blocks cleanly placed between roads (-64, 0, 64) so roads & sidewalks are always clear
export const CITY_BUILDINGS: BuildingCollider[] = [
  // Row z = -32 (between z = -64 and z = 0)
  { id: 'b1', x: -32, z: -32, halfW: 16, halfD: 16, height: 36, style: 'skyscraper', colorHex: 0x1e293b, neonHex: 0x06b6d4 },
  { id: 'b2', x: 32, z: -32, halfW: 15, halfD: 16, height: 22, style: 'artdeco', colorHex: 0xfef3c7, neonHex: 0xec4899 },
  { id: 'b3', x: -92, z: -32, halfW: 14, halfD: 16, height: 28, style: 'skyscraper', colorHex: 0x334155, neonHex: 0x38bdf8 },
  // Row z = +32 (between z = 0 and z = +64)
  { id: 'b4', x: -32, z: 32, halfW: 16, halfD: 15, height: 44, style: 'skyscraper', colorHex: 0x0f172a, neonHex: 0xa855f7 },
  { id: 'b5', x: 32, z: 32, halfW: 15, halfD: 15, height: 18, style: 'hotel', colorHex: 0xfde68a, neonHex: 0xf43f5e },
  { id: 'b6', x: -92, z: 32, halfW: 14, halfD: 15, height: 24, style: 'plaza', colorHex: 0x475569, neonHex: 0x22d3ee },
  // Row z = -92 (south of z = -64)
  { id: 'b7', x: -32, z: -92, halfW: 16, halfD: 14, height: 30, style: 'skyscraper', colorHex: 0x1e293b, neonHex: 0xf59e0b },
  { id: 'b8', x: 32, z: -92, halfW: 14, halfD: 14, height: 20, style: 'artdeco', colorHex: 0xfecdd3, neonHex: 0xec4899 },
  // Row z = +92 (north of z = +64)
  { id: 'b9', x: -32, z: 92, halfW: 16, halfD: 14, height: 32, style: 'skyscraper', colorHex: 0x1e293b, neonHex: 0x06b6d4 },
  { id: 'b10', x: 32, z: 92, halfW: 14, halfD: 14, height: 19, style: 'hotel', colorHex: 0xe0f2fe, neonHex: 0x06b6d4 },
];

export interface VehicleState {
  id: string;
  name: string;
  type: 'sports' | 'muscle' | 'police' | 'suv';
  x: number;
  z: number;
  angle: number; // radians, 0 = +Z forward
  speed: number; // m/s
  maxSpeed: number;
  accel: number;
  turnRate: number;
  health: number;
  isPlayerDriven: boolean;
}

export interface VehicleInput {
  throttle: number; // -1..1
  steer: number; // -1..1
  handbrake: boolean;
}

export function resolveCircleBuildings(
  x: number,
  z: number,
  radius: number,
  buildings: BuildingCollider[] = CITY_BUILDINGS,
): { x: number; z: number; collided: boolean } {
  let outX = Math.max(WORLD_BOUNDS.minX + radius, Math.min(WORLD_BOUNDS.maxX - radius, x));
  let outZ = Math.max(WORLD_BOUNDS.minZ + radius, Math.min(WORLD_BOUNDS.maxZ - radius, z));
  let collided = outX !== x || outZ !== z;

  for (const b of buildings) {
    const closestX = Math.max(b.x - b.halfW, Math.min(outX, b.x + b.halfW));
    const closestZ = Math.max(b.z - b.halfD, Math.min(outZ, b.z + b.halfD));
    const dx = outX - closestX;
    const dz = outZ - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      collided = true;
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        outX += (dx / dist) * push;
        outZ += (dz / dist) * push;
      } else {
        // Inside AABB fallback: push along nearest edge
        const overlapX = b.halfW + radius - Math.abs(outX - b.x);
        const overlapZ = b.halfD + radius - Math.abs(outZ - b.z);
        if (overlapX < overlapZ) {
          outX += outX >= b.x ? overlapX : -overlapX;
        } else {
          outZ += outZ >= b.z ? overlapZ : -overlapZ;
        }
      }
    }
  }

  return { x: outX, z: outZ, collided };
}

export function stepVehiclePhysics(
  v: VehicleState,
  input: VehicleInput,
  dt: number,
  buildings: BuildingCollider[] = CITY_BUILDINGS,
): { collided: boolean } {
  const clampedDt = Math.min(dt, 0.05);

  if (input.throttle > 0) {
    v.speed += v.accel * input.throttle * clampedDt;
  } else if (input.throttle < 0) {
    // Braking or reversing
    const brakeMult = v.speed > 0.5 ? 2.2 : 0.7;
    v.speed += v.accel * brakeMult * input.throttle * clampedDt;
  } else {
    // Natural rolling drag
    const drag = Math.exp(-2.4 * clampedDt);
    v.speed *= drag;
    if (Math.abs(v.speed) < 0.08) v.speed = 0;
  }

  if (input.handbrake) {
    v.speed *= Math.exp(-5.5 * clampedDt);
  }

  v.speed = Math.max(-v.maxSpeed * 0.4, Math.min(v.maxSpeed, v.speed));

  // Steering scales with speed so stationary cars do not spin in place
  const speedFactor = Math.min(1, Math.abs(v.speed) / 4.5);
  const reverseSign = v.speed >= -0.05 ? 1 : -1;
  v.angle -= input.steer * v.turnRate * speedFactor * reverseSign * clampedDt;

  const nextX = v.x + Math.sin(v.angle) * v.speed * clampedDt;
  const nextZ = v.z + Math.cos(v.angle) * v.speed * clampedDt;

  const res = resolveCircleBuildings(nextX, nextZ, 2.2, buildings);
  v.x = res.x;
  v.z = res.z;

  if (res.collided) {
    v.speed *= -0.32;
  }

  return { collided: res.collided };
}

export function stepPlayerWalk(
  x: number,
  z: number,
  moveX: number,
  moveZ: number,
  speed: number,
  dt: number,
  buildings: BuildingCollider[] = CITY_BUILDINGS,
): { x: number; z: number; movedDist: number; angle: number | null } {
  const clampedDt = Math.min(dt, 0.05);
  const len = Math.hypot(moveX, moveZ);
  if (len < 0.001) {
    return { x, z, movedDist: 0, angle: null };
  }
  const nx = moveX / len;
  const nz = moveZ / len;
  const targetX = x + nx * speed * clampedDt;
  const targetZ = z + nz * speed * clampedDt;
  const res = resolveCircleBuildings(targetX, targetZ, 0.65, buildings);
  const movedDist = Math.hypot(res.x - x, res.z - z);
  return {
    x: res.x,
    z: res.z,
    movedDist,
    angle: Math.atan2(nx, nz),
  };
}

export function findNearestVehicle(
  px: number,
  pz: number,
  vehicles: VehicleState[],
  maxDist = 5.5,
): VehicleState | null {
  let best: VehicleState | null = null;
  let bestDist = maxDist;
  for (const v of vehicles) {
    const d = Math.hypot(v.x - px, v.z - pz);
    if (d < bestDist) {
      bestDist = d;
      best = v;
    }
  }
  return best;
}

export function getDistrictName(x: number, z: number): string {
  if (x >= 72) return 'Vice Beach';
  if (x >= 44) return 'Ocean Drive';
  if (z >= 45) return 'Vice Harbor';
  if (z <= -45) return 'South Art Deco';
  if (x <= -45) return 'Westway Industrial';
  return 'Downtown Vice';
}

export type EnemyArchetype = 'guard' | 'kiter' | 'pursuer';

export interface EnemyActor {
  id: number;
  archetype: EnemyArchetype;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  angle: number;
  hp: number;
  maxHp: number;
  speed: number;
  attackCooldown: number;
  telegraphTimer: number;
  strafeDir: number;
  isDead: boolean;
  koTimer: number;
}

export function stepEnemyAI(
  enemy: EnemyActor,
  playerX: number,
  playerZ: number,
  dt: number,
  aggroActive: boolean,
  buildings: BuildingCollider[] = CITY_BUILDINGS,
): { fireShot: boolean } {
  const clampedDt = Math.min(dt, 0.05);
  if (enemy.isDead) {
    enemy.koTimer = Math.max(0, enemy.koTimer - clampedDt);
    return { fireShot: false };
  }

  enemy.attackCooldown = Math.max(0, enemy.attackCooldown - clampedDt);

  const dx = playerX - enemy.x;
  const dz = playerZ - enemy.z;
  const dist = Math.hypot(dx, dz);
  let fireShot = false;

  if (!aggroActive || dist > 62) {
    // Patrol around home position
    const hdx = enemy.homeX - enemy.x;
    const hdz = enemy.homeZ - enemy.z;
    const hDist = Math.hypot(hdx, hdz);
    if (hDist > 3) {
      const nx = hdx / hDist;
      const nz = hdz / hDist;
      const res = resolveCircleBuildings(
        enemy.x + nx * enemy.speed * 0.45 * clampedDt,
        enemy.z + nz * enemy.speed * 0.45 * clampedDt,
        0.65,
        buildings,
      );
      enemy.x = res.x;
      enemy.z = res.z;
      enemy.angle = Math.atan2(nx, nz);
    }
    enemy.telegraphTimer = 0;
    return { fireShot: false };
  }

  const dirX = dist > 0.001 ? dx / dist : 0;
  const dirZ = dist > 0.001 ? dz / dist : 1;
  enemy.angle = Math.atan2(dirX, dirZ);

  let moveX = 0;
  let moveZ = 0;

  if (enemy.archetype === 'guard') {
    // Holds turf, steps toward player only if far, fires from medium range
    if (dist > 18) {
      moveX = dirX * enemy.speed * 0.7;
      moveZ = dirZ * enemy.speed * 0.7;
    }
  } else if (enemy.archetype === 'kiter') {
    // Maintains optimal 14-20m distance while strafing laterally
    const perpX = -dirZ * enemy.strafeDir;
    const perpZ = dirX * enemy.strafeDir;
    if (dist < 13) {
      moveX = (-dirX * 0.65 + perpX * 0.75) * enemy.speed;
      moveZ = (-dirZ * 0.65 + perpZ * 0.75) * enemy.speed;
    } else if (dist > 22) {
      moveX = (dirX * 0.8 + perpX * 0.45) * enemy.speed;
      moveZ = (dirZ * 0.8 + perpZ * 0.45) * enemy.speed;
    } else {
      moveX = perpX * enemy.speed * 0.9;
      moveZ = perpZ * enemy.speed * 0.9;
    }
  } else {
    // Pursuer (Cops / Enforcers): aggressively closes distance
    if (dist > 5.5) {
      moveX = dirX * enemy.speed;
      moveZ = dirZ * enemy.speed;
    }
  }

  if (moveX !== 0 || moveZ !== 0) {
    const res = resolveCircleBuildings(
      enemy.x + moveX * clampedDt,
      enemy.z + moveZ * clampedDt,
      0.65,
      buildings,
    );
    enemy.x = res.x;
    enemy.z = res.z;
  }

  // Telegraph windup (0.35s) before firing when within 34m and off cooldown
  if (dist < 34 && enemy.attackCooldown <= 0) {
    enemy.telegraphTimer += clampedDt;
    if (enemy.telegraphTimer >= 0.35) {
      fireShot = true;
      enemy.telegraphTimer = 0;
      enemy.attackCooldown = enemy.archetype === 'kiter' ? 1.35 : 1.75;
    }
  } else {
    enemy.telegraphTimer = Math.max(0, enemy.telegraphTimer - clampedDt * 2);
  }

  return { fireShot };
}

export function computeWantedStars(heat: number): number {
  if (heat <= 0) return 0;
  if (heat < 25) return 1;
  if (heat < 60) return 2;
  if (heat < 110) return 3;
  if (heat < 170) return 4;
  return 5;
}

export function checkMissionReached(
  px: number,
  pz: number,
  targetX: number,
  targetZ: number,
  remainingEnemies: number,
  radius = 9,
): boolean {
  if (remainingEnemies > 0) return false;
  return Math.hypot(px - targetX, pz - targetZ) <= radius;
}
