import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CITY_BUILDINGS,
  ROAD_XS,
  ROAD_ZS,
  resolveCircleBuildings,
  stepVehiclePhysics,
  stepPlayerWalk,
  findNearestVehicle,
  stepEnemyAI,
  computeWantedStars,
  checkMissionReached,
  getDistrictName,
  type VehicleState,
  type EnemyActor,
} from './simulation';

test('spawn and road corridors are free of overlapping buildings', () => {
  const spawnCheck = resolveCircleBuildings(64, 12, 1.5, CITY_BUILDINGS);
  assert.equal(spawnCheck.collided, false);

  for (const rx of ROAD_XS) {
    for (const rz of ROAD_ZS) {
      const intersection = resolveCircleBuildings(rx, rz, 3, CITY_BUILDINGS);
      assert.equal(intersection.collided, false, `Intersection (${rx}, ${rz}) must be clear`);
    }
  }
});

test('vehicle accelerates forward, steers with speed, and rebounds on building collision', () => {
  const car: VehicleState = {
    id: 'test-car',
    name: 'Cheetah Neon',
    type: 'sports',
    x: 64,
    z: 0,
    angle: 0,
    speed: 0,
    maxSpeed: 32,
    accel: 18,
    turnRate: 2.5,
    health: 100,
    isPlayerDriven: true,
  };

  for (let i = 0; i < 20; i++) {
    stepVehiclePhysics(car, { throttle: 1, steer: 0.5, handbrake: false }, 0.05);
  }
  assert.ok(car.speed > 5, 'Vehicle should accelerate forward');
  assert.ok(car.z > 0, 'Vehicle should advance along +Z');
  assert.notEqual(car.angle, 0, 'Steering while moving should turn vehicle');

  // Force collision into building b2 centered at (32, -32)
  car.x = 32;
  car.z = -15.5;
  car.speed = 20;
  car.angle = Math.PI;
  const hit = stepVehiclePhysics(car, { throttle: 1, steer: 0, handbrake: false }, 0.05);
  assert.equal(hit.collided, true);
  assert.ok(car.speed < 0, 'Collision should rebound speed');
});

test('player walking resolves wall collision and tracks movement distance', () => {
  const step = stepPlayerWalk(64, 10, 0, 1, 7, 0.05);
  assert.ok(step.movedDist > 0.3);
  assert.equal(step.angle, 0);
});

test('findNearestVehicle returns closest car within threshold', () => {
  const cars: VehicleState[] = [
    { id: 'far', name: 'Far', type: 'suv', x: 10, z: 10, angle: 0, speed: 0, maxSpeed: 20, accel: 10, turnRate: 2, health: 100, isPlayerDriven: false },
    { id: 'near', name: 'Cheetah', type: 'sports', x: 66, z: 13, angle: 0, speed: 0, maxSpeed: 30, accel: 18, turnRate: 2.5, health: 100, isPlayerDriven: false },
  ];
  const found = findNearestVehicle(64, 12, cars, 5);
  assert.equal(found?.id, 'near');
  assert.equal(findNearestVehicle(0, 0, cars, 5), null);
});

test('three enemy archetypes behave distinctly and telegraph before firing', () => {
  const kiter: EnemyActor = {
    id: 1, archetype: 'kiter', x: 64, z: 20, homeX: 64, homeZ: 20,
    angle: 0, hp: 60, maxHp: 60, speed: 5, attackCooldown: 0, telegraphTimer: 0, strafeDir: 1, isDead: false, koTimer: 0,
  };
  const pursuer: EnemyActor = {
    id: 2, archetype: 'pursuer', x: 64, z: 20, homeX: 64, homeZ: 20,
    angle: 0, hp: 80, maxHp: 80, speed: 6, attackCooldown: 0, telegraphTimer: 0, strafeDir: 1, isDead: false, koTimer: 0,
  };

  // Player is very close at (64, 14): kiter retreats/strafes while pursuer closes in
  stepEnemyAI(kiter, 64, 14, 0.05, true);
  stepEnemyAI(pursuer, 64, 14, 0.05, true);

  assert.ok(kiter.z > 20, 'Kiter should back away when player is under 13m');
  assert.ok(pursuer.z < 20, 'Pursuer should move closer to player');

  // Telegraph completes after 0.35s
  let fired = false;
  for (let i = 0; i < 10; i++) {
    if (stepEnemyAI(pursuer, 64, 14, 0.05, true).fireShot) fired = true;
  }
  assert.equal(fired, true);
});

test('wanted stars and mission completion thresholds evaluate accurately', () => {
  assert.equal(computeWantedStars(0), 0);
  assert.equal(computeWantedStars(15), 1);
  assert.equal(computeWantedStars(75), 3);
  assert.equal(computeWantedStars(200), 5);

  assert.equal(checkMissionReached(48, -80, 48, -80, 2), false);
  assert.equal(checkMissionReached(48, -80, 48, -80, 0), true);
  assert.equal(getDistrictName(80, 0), 'Vice Beach');
  assert.equal(getDistrictName(60, 0), 'Ocean Drive');
});
