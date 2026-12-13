import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { Character, GameState, HudSnapshot, Mission, Weapon } from '../types';
import {
  CITY_BUILDINGS,
  EnemyActor,
  ROAD_HALF_WIDTH,
  ROAD_XS,
  ROAD_ZS,
  VehicleState,
  checkMissionReached,
  computeWantedStars,
  findNearestVehicle,
  getDistrictName,
  stepEnemyAI,
  stepPlayerWalk,
  stepVehiclePhysics,
} from '../game/simulation';
import {
  createAsphaltTexture,
  createContactShadowTexture,
  createSandTexture,
  createSidewalkTexture,
} from '../game/textures';
import {
  CharacterRig,
  VehicleRig,
  createArtDecoBuilding,
  createCharacterRig,
  createPalmTreeGroup,
  createVehicleMesh,
} from '../game/models';
import { sound } from '../game/audio';

interface ViceWorld3DProps {
  gameState: GameState;
  character: Character;
  currentWeapon: Weapon;
  activeMission: Mission | null;
  spawnRideNonce: number;
  resetRunNonce: number;
  minimapCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onMissionComplete: (mission: Mission) => void;
  onGameOver: (snapshot: HudSnapshot) => void;
  onWeaponAmmoChange: (weaponId: string, ammo: number, maxAmmo: number) => void;
}

// Pre-allocated scratch math helpers (Zero-GC render loop)
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _lookCurrent = new THREE.Vector3();
const _dummy = new THREE.Object3D();

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

interface TracerSlot {
  mesh: THREE.Mesh;
  life: number;
}

export const ViceWorld3D: React.FC<ViceWorld3DProps> = ({
  gameState,
  character,
  currentWeapon,
  activeMission,
  spawnRideNonce,
  resetRunNonce,
  minimapCanvasRef,
  onHudUpdate,
  onMissionComplete,
  onGameOver,
  onWeaponAmmoChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Store live props in refs so WebGL mount runs strictly once
  const gameStateRef = useRef<GameState>(gameState);
  const characterRef = useRef<Character>(character);
  const weaponRef = useRef<Weapon>(currentWeapon);
  const missionRef = useRef<Mission | null>(activeMission);
  const callbacksRef = useRef({
    onHudUpdate,
    onMissionComplete,
    onGameOver,
    onWeaponAmmoChange,
  });

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    characterRef.current = character;
  }, [character]);

  useEffect(() => {
    weaponRef.current = currentWeapon;
  }, [currentWeapon]);

  useEffect(() => {
    missionRef.current = activeMission;
  }, [activeMission]);

  useEffect(() => {
    callbacksRef.current = {
      onHudUpdate,
      onMissionComplete,
      onGameOver,
      onWeaponAmmoChange,
    };
  }, [onHudUpdate, onMissionComplete, onGameOver, onWeaponAmmoChange]);

  const spawnRideTriggerRef = useRef(0);
  const resetRunTriggerRef = useRef(0);

  useEffect(() => {
    if (spawnRideNonce > 0) spawnRideTriggerRef.current = spawnRideNonce;
  }, [spawnRideNonce]);

  useEffect(() => {
    if (resetRunNonce > 0) resetRunTriggerRef.current = resetRunNonce;
  }, [resetRunNonce]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software-WebGL probe
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer setup
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // 3. Scene, Sky, Environment & Golden-Hour Lighting
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x2b1d3d, 0.0042);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const sky = new Sky();
    sky.scale.setScalar(4500);
    scene.add(sky);
    const skyUniforms = sky.material.uniforms;
    skyUniforms['turbidity'].value = 8.5;
    skyUniforms['rayleigh'].value = 2.6;
    skyUniforms['mieCoefficient'].value = 0.006;
    skyUniforms['mieDirectionalG'].value = 0.82;
    const sunPos = new THREE.Vector3();
    const phi = THREE.MathUtils.degToRad(90 - 7.5); // Golden hour low sunset sun
    const theta = THREE.MathUtils.degToRad(115);
    sunPos.setFromSphericalCoords(1, phi, theta);
    skyUniforms['sunPosition'].value.copy(sunPos);

    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x3b1f3b, 0.72);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffb36b, 2.2);
    sunLight.position.set(120, 58, -60);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 10;
      sunLight.shadow.camera.far = 360;
      const d = 135;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0005;
    }
    scene.add(sunLight);

    // Camera
    const camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.5,
      900,
    );
    camera.position.set(78, 22, 42);

    // 4. Ground, Roads, Vice Beach & Ocean Horizon
    const shadowTex = createContactShadowTexture();
    const sidewalkTex = createSidewalkTexture(maxAniso);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: sidewalkTex,
      roughness: 0.85,
      metalness: 0.05,
    });
    const cityGround = new THREE.Mesh(new THREE.PlaneGeometry(240, 280), groundMat);
    cityGround.rotation.x = -Math.PI / 2;
    cityGround.position.set(-18, 0, 0);
    cityGround.receiveShadow = true;
    scene.add(cityGround);

    // Roads cleanly layered at y = 0.03 to avoid Z-fighting
    const asphaltTex = createAsphaltTexture(maxAniso);
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: asphaltTex,
      roughness: 0.76,
      metalness: 0.08,
    });

    for (const rx of ROAD_XS) {
      const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, 240), roadMat);
      roadNS.rotation.x = -Math.PI / 2;
      roadNS.position.set(rx, 0.03, 0);
      roadNS.receiveShadow = true;
      scene.add(roadNS);
    }

    const roadEWMat = roadMat.clone();
    const roadEWTex = asphaltTex.clone();
    roadEWTex.needsUpdate = true;
    roadEWTex.rotation = Math.PI / 2;
    roadEWMat.map = roadEWTex;

    for (const rz of ROAD_ZS) {
      const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(220, ROAD_HALF_WIDTH * 2), roadEWMat);
      roadEW.rotation.x = -Math.PI / 2;
      roadEW.position.set(-10, 0.035, rz);
      roadEW.receiveShadow = true;
      scene.add(roadEW);
    }

    // Vice Beach Sand Strip
    const sandTex = createSandTexture(maxAniso);
    const beachMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: sandTex,
      roughness: 0.92,
      metalness: 0.02,
    });
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(42, 320), beachMat);
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(93, 0.02, 0);
    beach.receiveShadow = true;
    scene.add(beach);

    // Atlantic Ocean Surface (natural eastern perimeter)
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0e7490,
      roughness: 0.16,
      metalness: 0.65,
    });
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(500, 700), oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(360, -0.35, 0);
    scene.add(ocean);

    // Distant horizon hills/causeway silhouette on the west & north/south
    const borderMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
    const westRidge = new THREE.Mesh(new THREE.BoxGeometry(24, 6, 320), borderMat);
    westRidge.position.set(-124, 3, 0);
    scene.add(westRidge);

    // 5. Art Deco Buildings & Ocean Drive Palm Trees
    for (const b of CITY_BUILDINGS) {
      scene.add(createArtDecoBuilding(b, maxAniso));
    }

    for (let z = -100; z <= 100; z += 20) {
      if (Math.abs(z % 64) < 10) continue; // Keep intersections clear
      const palm = createPalmTreeGroup();
      palm.position.set(74.5, 0, z);
      palm.rotation.y = z * 0.4;
      palm.scale.setScalar(0.9 + ((Math.abs(z) % 3) * 0.12));
      scene.add(palm);

      // Streetlamp on the west side of Ocean Drive
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.14, 5.5, 6),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 }),
      );
      pole.position.set(55.5, 2.75, z);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.8 }),
      );
      bulb.position.set(55.5, 5.6, z);
      scene.add(pole, bulb);
    }

    // 6. Mission Beacon Marker
    const beaconGroup = new THREE.Group();
    const beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(3.2, 4.2, 32),
      new THREE.MeshBasicMaterial({ color: 0xec4899, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    );
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.position.y = 0.08;
    const beaconBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 1.4, 36, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xec4899, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    );
    beaconBeam.position.y = 18;
    beaconGroup.add(beaconRing, beaconBeam);
    scene.add(beaconGroup);

    // 7. Player Rig & Vehicles
    let activeCharId = characterRef.current.id;
    let playerRig: CharacterRig = createCharacterRig(
      activeCharId === 'lucia' ? 0xec4899 : 0x0ea5e9,
      0x1e293b,
      0x111827,
      shadowTex,
      true,
    );
    scene.add(playerRig.group);

    const vehicles: { state: VehicleState; rig: VehicleRig }[] = [];
    const spawnInitialVehicles = () => {
      for (const v of vehicles) scene.remove(v.rig.group);
      vehicles.length = 0;

      const specs: Array<{ state: VehicleState; color: number }> = [
        {
          state: {
            id: 'cheetah',
            name: 'Cheetah Neon',
            type: 'sports',
            x: 66.5,
            z: 11.5,
            angle: Math.PI,
            speed: 0,
            maxSpeed: 34,
            accel: 22,
            turnRate: 2.5,
            health: 100,
            isPlayerDriven: false,
          },
          color: 0xd946ef,
        },
        {
          state: {
            id: 'banshee',
            name: 'Banshee Coastal',
            type: 'sports',
            x: 61.5,
            z: -34,
            angle: 0,
            speed: 0,
            maxSpeed: 33,
            accel: 21,
            turnRate: 2.4,
            health: 100,
            isPlayerDriven: false,
          },
          color: 0x06b6d4,
        },
        {
          state: {
            id: 'dominator',
            name: 'Dominator GT',
            type: 'muscle',
            x: 2,
            z: 18,
            angle: Math.PI,
            speed: 0,
            maxSpeed: 29,
            accel: 19,
            turnRate: 2.2,
            health: 120,
            isPlayerDriven: false,
          },
          color: 0xf59e0b,
        },
        {
          state: {
            id: 'patriot',
            name: 'Patriot 4x4',
            type: 'suv',
            x: -64,
            z: 16,
            angle: 0,
            speed: 0,
            maxSpeed: 24,
            accel: 15,
            turnRate: 2.0,
            health: 160,
            isPlayerDriven: false,
          },
          color: 0x475569,
        },
        {
          state: {
            id: 'vcpd-1',
            name: 'VCPD Cruiser',
            type: 'police',
            x: -2,
            z: -62,
            angle: Math.PI / 2,
            speed: 0,
            maxSpeed: 31,
            accel: 20,
            turnRate: 2.4,
            health: 120,
            isPlayerDriven: false,
          },
          color: 0x1e293b,
        },
      ];

      for (const s of specs) {
        const rig = createVehicleMesh(s.state.type, s.color, shadowTex);
        rig.group.position.set(s.state.x, 0, s.state.z);
        rig.group.rotation.y = s.state.angle;
        scene.add(rig.group);
        vehicles.push({ state: s.state, rig });
      }
    };
    spawnInitialVehicles();

    // 8. Enemies (with 3 archetypes + telegraph rings)
    const enemies: { actor: EnemyActor; rig: CharacterRig; telegraphRing: THREE.Mesh }[] = [];
    let lastMissionId = '';

    const rebuildMissionEnemies = (m: Mission | null) => {
      for (const e of enemies) {
        scene.remove(e.rig.group);
        scene.remove(e.telegraphRing);
      }
      enemies.length = 0;

      const count = m ? m.enemiesToClear : 0;
      const cx = m ? m.targetX : 48;
      const cz = m ? m.targetZ : -80;

      const archetypes: Array<'guard' | 'kiter' | 'pursuer'> = ['guard', 'kiter', 'pursuer'];
      for (let i = 0; i < count; i++) {
        const arch = archetypes[i % archetypes.length];
        const ang = (i / Math.max(1, count)) * Math.PI * 2;
        const ex = cx + Math.cos(ang) * 7.5;
        const ez = cz + Math.sin(ang) * 7.5;
        const shirt = arch === 'pursuer' ? 0x1d4ed8 : arch === 'kiter' ? 0xd97706 : 0xb91c1c;
        const rig = createCharacterRig(shirt, 0x0f172a, 0x09090b, shadowTex, true);
        rig.group.position.set(ex, 0, ez);
        scene.add(rig.group);

        const telegraphRing = new THREE.Mesh(
          new THREE.RingGeometry(0.85, 1.15, 20),
          new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0 }),
        );
        telegraphRing.rotation.x = -Math.PI / 2;
        telegraphRing.position.set(ex, 0.06, ez);
        scene.add(telegraphRing);

        enemies.push({
          actor: {
            id: i + 1,
            archetype: arch,
            x: ex,
            z: ez,
            homeX: ex,
            homeZ: ez,
            angle: 0,
            hp: arch === 'pursuer' ? 90 : 70,
            maxHp: arch === 'pursuer' ? 90 : 70,
            speed: arch === 'pursuer' ? 5.6 : 4.8,
            attackCooldown: 0.6 + i * 0.25,
            telegraphTimer: 0,
            strafeDir: i % 2 === 0 ? 1 : -1,
            isDead: false,
            koTimer: 0,
          },
          rig,
          telegraphRing,
        });
      }

      // Also add 2 ambient police / rival patrols if wanted escalates
      lastMissionId = m?.id || 'none';
    };

    rebuildMissionEnemies(missionRef.current);

    // 9. Zero-GC Pooled Particle Ring Buffer (InstancedMesh) & Tracers
    const MAX_PARTICLES = 90;
    const particleMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.22, 0.22, 0.22),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      MAX_PARTICLES,
    );
    particleMesh.frustumCulled = false;
    scene.add(particleMesh);

    const particles: ParticleSlot[] = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.5,
      color: new THREE.Color(0xfacc15),
    }));
    let particleCursor = 0;

    const emitBurst = (x: number, y: number, z: number, count: number, hexColor: number, speed = 8) => {
      for (let i = 0; i < count; i++) {
        const slot = particles[particleCursor];
        particleCursor = (particleCursor + 1) % MAX_PARTICLES;
        slot.active = true;
        slot.x = x;
        slot.y = y;
        slot.z = z;
        const a = Math.random() * Math.PI * 2;
        const spd = (0.4 + Math.random() * 0.8) * speed;
        slot.vx = Math.cos(a) * spd;
        slot.vy = 2.5 + Math.random() * 5.5;
        slot.vz = Math.sin(a) * spd;
        slot.maxLife = 0.28 + Math.random() * 0.25;
        slot.life = slot.maxLife;
        slot.color.setHex(hexColor);
      }
    };

    const tracers: TracerSlot[] = [];
    const tracerGeo = new THREE.BoxGeometry(0.08, 0.08, 1);
    const tracerMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const spawnTracer = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => {
      const dist = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
      const m = new THREE.Mesh(tracerGeo, tracerMat);
      m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
      m.scale.set(1, 1, Math.max(0.5, dist));
      m.lookAt(x2, y2, z2);
      scene.add(m);
      tracers.push({ mesh: m, life: 0.08 });
    };

    // 10. Mutable Simulation State
    let playerX = 63;
    let playerZ = 14;
    let playerAngle = Math.PI; // Facing south down Ocean Drive
    let gaitPhase = 0;
    let health = characterRef.current.health;
    let armor = characterRef.current.armor;
    let cash = 250000;
    let wantedHeat = 0;
    let kills = 0;
    let missionsCompleted = 0;
    let drivingVehicle: VehicleState | null = null;
    let lastShotAt = 0;
    let hitstopTimer = 0;
    let trauma = 0;
    let sirenCooldown = 0;
    let elapsedSec = 0;
    let lastHudSync = 0;
    let lastAppliedResetNonce = 0;
    let lastAppliedSpawnRideNonce = 0;
    let gameoverTriggered = false;

    const resetSimulation = () => {
      playerX = 63;
      playerZ = 14;
      playerAngle = Math.PI;
      gaitPhase = 0;
      health = characterRef.current.maxHealth;
      armor = characterRef.current.maxArmor;
      wantedHeat = 0;
      drivingVehicle = null;
      gameoverTriggered = false;
      elapsedSec = 0;
      spawnInitialVehicles();
      rebuildMissionEnemies(missionRef.current);
    };

    // 11. Unified Input Handling
    const keysPressed = new Set<string>();
    let mouseDown = false;
    let fireJustPressed = false;
    let enterExitJustPressed = false;
    let reloadJustPressed = false;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      keysPressed.add(e.code);
      if (e.code === 'KeyF') enterExitJustPressed = true;
      if (e.code === 'KeyR') reloadJustPressed = true;
      if (e.code === 'KeyJ') fireJustPressed = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.delete(e.code);
    };

    const onBlur = () => {
      keysPressed.clear();
      mouseDown = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (gameStateRef.current !== 'playing') return;
      if (e.target !== renderer.domElement) return;
      if (e.button === 0) {
        mouseDown = true;
        fireJustPressed = true;
      }
    };

    const onPointerUp = () => {
      mouseDown = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onBlur);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp viewport sizing
    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // WebGL context loss guard
    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 12. Weapon firing helper
    const tryFireWeapon = (nowMs: number) => {
      const w = weaponRef.current;
      if (nowMs - lastShotAt < w.fireRateMs) return;
      if (w.ammo <= 0) {
        if (w.maxAmmo > 0) {
          const load = Math.min(w.clipSize, w.maxAmmo);
          w.ammo = load;
          w.maxAmmo -= load;
          callbacksRef.current.onWeaponAmmoChange(w.id, w.ammo, w.maxAmmo);
          sound.playClick();
        }
        return;
      }

      lastShotAt = nowMs;
      w.ammo -= 1;
      callbacksRef.current.onWeaponAmmoChange(w.id, w.ammo, w.maxAmmo);
      sound.playGunshot(w.id);

      const aimAngle = drivingVehicle ? drivingVehicle.angle : playerAngle;
      const originX = drivingVehicle ? drivingVehicle.x : playerX;
      const originZ = drivingVehicle ? drivingVehicle.z : playerZ;
      const originY = drivingVehicle ? 1.1 : 1.35;

      trauma = Math.min(1, trauma + (w.id === 'shotgun' ? 0.34 : 0.16));

      for (let p = 0; p < w.pellets; p++) {
        const spreadAngle = aimAngle + (Math.random() - 0.5) * w.spread;
        const dirX = Math.sin(spreadAngle);
        const dirZ = Math.cos(spreadAngle);
        let hitX = originX + dirX * w.range;
        let hitZ = originZ + dirZ * w.range;
        let bestDist = w.range;
        let hitEnemyIndex = -1;

        for (let idx = 0; idx < enemies.length; idx++) {
          const e = enemies[idx];
          if (e.actor.isDead) continue;
          const ex = e.actor.x - originX;
          const ez = e.actor.z - originZ;
          const proj = ex * dirX + ez * dirZ;
          if (proj > 0 && proj < bestDist) {
            const perpSq = ex * ex + ez * ez - proj * proj;
            if (perpSq < 1.15 * 1.15) {
              bestDist = proj;
              hitEnemyIndex = idx;
            }
          }
        }

        if (hitEnemyIndex >= 0) {
          const target = enemies[hitEnemyIndex];
          hitX = originX + dirX * bestDist;
          hitZ = originZ + dirZ * bestDist;
          target.actor.hp -= w.damage;
          sound.playHit();
          emitBurst(hitX, 1.2, hitZ, 10, 0xf43f5e, 7);
          hitstopTimer = 0.035;
          wantedHeat += 12;

          if (target.actor.hp <= 0) {
            target.actor.isDead = true;
            target.actor.koTimer = 0.45;
            kills += 1;
            cash += 500;
            wantedHeat += 18;
            emitBurst(target.actor.x, 1.1, target.actor.z, 18, 0xf59e0b, 10);
          }
        } else {
          emitBurst(hitX, 0.8, hitZ, 4, 0xfacc15, 5);
        }

        spawnTracer(originX + dirX * 0.9, originY, originZ + dirZ * 0.9, hitX, originY, hitZ);
      }

      // Firing in public attracts minor wanted attention
      wantedHeat += 2.5;
    };

    // 13. Minimap renderer
    const drawMinimap = (px: number, pz: number, ang: number, m: Mission | null) => {
      const mm = minimapCanvasRef.current;
      if (!mm) return;
      const mctx = mm.getContext('2d');
      if (!mctx) return;

      const w = mm.width;
      const h = mm.height;
      mctx.clearRect(0, 0, w, h);

      mctx.fillStyle = '#090e1a';
      mctx.fillRect(0, 0, w, h);

      const scale = 0.72;
      const toMap = (wx: number, wz: number) => ({
        mx: w / 2 + (wx - px) * scale,
        my: h / 2 + (wz - pz) * scale,
      });

      // Ocean strip
      const oceanStart = toMap(108, 0);
      mctx.fillStyle = '#0c4a6e';
      mctx.fillRect(oceanStart.mx, 0, w, h);

      // Roads
      mctx.strokeStyle = '#334155';
      mctx.lineWidth = 9;
      for (const rx of ROAD_XS) {
        const p1 = toMap(rx, -130);
        const p2 = toMap(rx, 130);
        mctx.beginPath();
        mctx.moveTo(p1.mx, p1.my);
        mctx.lineTo(p2.mx, p2.my);
        mctx.stroke();
      }
      for (const rz of ROAD_ZS) {
        const p1 = toMap(-130, rz);
        const p2 = toMap(130, rz);
        mctx.beginPath();
        mctx.moveTo(p1.mx, p1.my);
        mctx.lineTo(p2.mx, p2.my);
        mctx.stroke();
      }

      // Buildings
      mctx.fillStyle = '#1e293b';
      for (const b of CITY_BUILDINGS) {
        const tl = toMap(b.x - b.halfW, b.z - b.halfD);
        mctx.fillRect(tl.mx, tl.my, b.halfW * 2 * scale, b.halfD * 2 * scale);
      }

      // Vehicles
      mctx.fillStyle = '#38bdf8';
      for (const v of vehicles) {
        if (v.state === drivingVehicle) continue;
        const vp = toMap(v.state.x, v.state.z);
        mctx.fillRect(vp.mx - 2, vp.my - 2, 4, 4);
      }

      // Enemies
      mctx.fillStyle = '#f43f5e';
      for (const e of enemies) {
        if (e.actor.isDead) continue;
        const ep = toMap(e.actor.x, e.actor.z);
        mctx.beginPath();
        mctx.arc(ep.mx, ep.my, 3, 0, Math.PI * 2);
        mctx.fill();
      }

      // Active Mission Target
      if (m) {
        const mp = toMap(m.targetX, m.targetZ);
        mctx.fillStyle = '#ec4899';
        mctx.beginPath();
        mctx.arc(mp.mx, mp.my, 5, 0, Math.PI * 2);
        mctx.fill();
        mctx.strokeStyle = '#ffffff';
        mctx.lineWidth = 1.5;
        mctx.stroke();
      }

      // Player heading arrow at center
      mctx.save();
      mctx.translate(w / 2, h / 2);
      mctx.rotate(-ang + Math.PI);
      mctx.fillStyle = '#22d3ee';
      mctx.beginPath();
      mctx.moveTo(0, -6);
      mctx.lineTo(5, 5);
      mctx.lineTo(0, 2);
      mctx.lineTo(-5, 5);
      mctx.closePath();
      mctx.fill();
      mctx.restore();
    };

    // 14. Main Loop (Software WebGL paced with afterDraw, GPU with rAF)
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      // Sync character switch if changed
      if (characterRef.current.id !== activeCharId) {
        activeCharId = characterRef.current.id;
        scene.remove(playerRig.group);
        playerRig = createCharacterRig(
          activeCharId === 'lucia' ? 0xec4899 : 0x0ea5e9,
          0x1e293b,
          0x111827,
          shadowTex,
          true,
        );
        scene.add(playerRig.group);
      }

      // Handle reset trigger
      if (resetRunTriggerRef.current !== lastAppliedResetNonce) {
        lastAppliedResetNonce = resetRunTriggerRef.current;
        resetSimulation();
      }

      // Handle Phone "Deliver Personal Ride" trigger
      if (spawnRideTriggerRef.current !== lastAppliedSpawnRideNonce) {
        lastAppliedSpawnRideNonce = spawnRideTriggerRef.current;
        const heroCar = vehicles[0];
        if (heroCar) {
          heroCar.state.x = playerX + 4;
          heroCar.state.z = playerZ + 2;
          heroCar.state.speed = 0;
          heroCar.state.angle = playerAngle;
          emitBurst(heroCar.state.x, 1.2, heroCar.state.z, 12, 0x06b6d4, 6);
        }
      }

      // Sync mission enemies if mission changed
      const curMission = missionRef.current;
      if ((curMission?.id || 'none') !== lastMissionId) {
        rebuildMissionEnemies(curMission);
      }

      if (curMission) {
        beaconGroup.visible = true;
        beaconGroup.position.set(curMission.targetX, 0, curMission.targetZ);
        beaconRing.rotation.z += dt * 1.4;
      } else {
        beaconGroup.visible = false;
      }

      // Title screen Live World Camera Tour
      const mode = gameStateRef.current;
      if (mode === 'title') {
        const t = now * 0.00022;
        camera.position.set(
          74 + Math.cos(t) * 18,
          16 + Math.sin(t * 1.3) * 3,
          Math.sin(t) * 48,
        );
        _lookGoal.set(34, 6, 0);
        camera.lookAt(_lookGoal);

        // Animate ambient traffic patrol on Ocean Drive
        const cruiseCar = vehicles[1];
        if (cruiseCar) {
          cruiseCar.state.z += dt * 11;
          if (cruiseCar.state.z > 95) cruiseCar.state.z = -95;
          cruiseCar.rig.group.position.set(cruiseCar.state.x, 0, cruiseCar.state.z);
          for (const w of cruiseCar.rig.wheels) w.rotation.x += dt * 8;
        }
      } else if (mode === 'playing') {
        elapsedSec += dt;
        const inHitstop = hitstopTimer > 0;
        if (inHitstop) {
          hitstopTimer = Math.max(0, hitstopTimer - dt);
        }

        // Trauma decay
        trauma = Math.max(0, trauma - dt * 2.2);

        if (!inHitstop && !gameoverTriggered) {
          // Wanted heat slowly decays if out of combat
          wantedHeat = Math.max(0, wantedHeat - dt * 1.4);
          const wantedStars = computeWantedStars(wantedHeat);

          // Reload weapon on R
          if (reloadJustPressed) {
            reloadJustPressed = false;
            const w = weaponRef.current;
            if (w.ammo < w.clipSize && w.maxAmmo > 0) {
              const need = Math.min(w.clipSize - w.ammo, w.maxAmmo);
              w.ammo += need;
              w.maxAmmo -= need;
              callbacksRef.current.onWeaponAmmoChange(w.id, w.ammo, w.maxAmmo);
              sound.playClick();
            }
          }

          // Enter / Exit nearest vehicle on F
          if (enterExitJustPressed) {
            enterExitJustPressed = false;
            if (drivingVehicle) {
              drivingVehicle.isPlayerDriven = false;
              playerX = drivingVehicle.x - Math.cos(drivingVehicle.angle) * 2.4;
              playerZ = drivingVehicle.z + Math.sin(drivingVehicle.angle) * 2.4;
              drivingVehicle = null;
              sound.playEngineToggle();
            } else {
              const near = findNearestVehicle(
                playerX,
                playerZ,
                vehicles.map((v) => v.state),
                5.5,
              );
              if (near) {
                drivingVehicle = near;
                near.isPlayerDriven = true;
                sound.playEngineToggle();
              }
            }
          }

          // Movement / Driving
          const up = keysPressed.has('KeyW') || keysPressed.has('ArrowUp');
          const down = keysPressed.has('KeyS') || keysPressed.has('ArrowDown');
          const left = keysPressed.has('KeyA') || keysPressed.has('ArrowLeft');
          const right = keysPressed.has('KeyD') || keysPressed.has('ArrowRight');
          const sprint = keysPressed.has('ShiftLeft') || keysPressed.has('ShiftRight');
          const space = keysPressed.has('Space');

          if (drivingVehicle) {
            const throttle = (up ? 1 : 0) - (down ? 1 : 0);
            const steer = (right ? 1 : 0) - (left ? 1 : 0);
            const res = stepVehiclePhysics(
              drivingVehicle,
              { throttle, steer, handbrake: space },
              dt,
            );
            if (res.collided) {
              trauma = Math.min(1, trauma + 0.35);
              sound.playHit();
            }
            playerX = drivingVehicle.x;
            playerZ = drivingVehicle.z;
            playerAngle = drivingVehicle.angle;
            playerRig.group.visible = false;
          } else {
            playerRig.group.visible = true;
            // Camera-relative planar movement (camera looks roughly along -Z / player yaw)
            const camForwardX = Math.sin(playerAngle);
            const camForwardZ = Math.cos(playerAngle);
            let moveX = 0;
            let moveZ = 0;

            if (up) moveZ -= 1;
            if (down) moveZ += 1;
            if (left) moveX -= 1;
            if (right) moveX += 1;

            // Keep cardinal WASD intuitive in world orientation matching camera behind player
            const walkSpeed = sprint ? 11.5 : 7.4;
            const walk = stepPlayerWalk(playerX, playerZ, moveX, moveZ, walkSpeed, dt);
            playerX = walk.x;
            playerZ = walk.z;

            if (walk.angle !== null) {
              // Smoothly turn player toward walking direction
              let diff = walk.angle - playerAngle;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              playerAngle += diff * (1 - Math.exp(-14 * dt));
              gaitPhase += walk.movedDist * 2.2;
            } else {
              // Dampen walk swing back to neutral
              gaitPhase = Math.round(gaitPhase / Math.PI) * Math.PI;
            }
            void camForwardX;
            void camForwardZ;
          }

          // Weapon shooting (mouse button or J)
          if (mouseDown || fireJustPressed || keysPressed.has('KeyJ')) {
            fireJustPressed = false;
            tryFireWeapon(now);
          }

          // Update Vehicles & Police Cruiser AI when wanted
          for (const v of vehicles) {
            if (!v.state.isPlayerDriven) {
              if (v.state.type === 'police' && wantedStars > 0) {
                const dx = playerX - v.state.x;
                const dz = playerZ - v.state.z;
                const dist = Math.hypot(dx, dz);
                if (dist > 14) {
                  const targetAng = Math.atan2(dx, dz);
                  let diff = targetAng - v.state.angle;
                  while (diff > Math.PI) diff -= Math.PI * 2;
                  while (diff < -Math.PI) diff += Math.PI * 2;
                  const steerCmd = Math.max(-1, Math.min(1, diff * -1.4));
                  stepVehiclePhysics(v.state, { throttle: 0.78, steer: steerCmd, handbrake: false }, dt);
                } else {
                  stepVehiclePhysics(v.state, { throttle: 0, steer: 0, handbrake: true }, dt);
                }

                sirenCooldown -= dt;
                if (sirenCooldown <= 0 && dist < 50) {
                  sound.playSirenBlip();
                  sirenCooldown = 0.9;
                }
              } else {
                stepVehiclePhysics(v.state, { throttle: 0, steer: 0, handbrake: false }, dt);
              }
            }

            v.rig.group.position.set(v.state.x, 0, v.state.z);
            v.rig.group.rotation.y = v.state.angle;
            const wheelSpin = v.state.speed * dt * 2.6;
            for (const w of v.rig.wheels) w.rotation.x += wheelSpin;

            // Police flashing lightbar
            if (v.rig.policeRedLight && v.rig.policeBlueLight) {
              const flash = Math.floor(now / 180) % 2 === 0;
              (v.rig.policeRedLight.material as THREE.MeshStandardMaterial).emissiveIntensity =
                wantedStars > 0 || v.state.type === 'police' ? (flash ? 3.2 : 0.2) : 0.2;
              (v.rig.policeBlueLight.material as THREE.MeshStandardMaterial).emissiveIntensity =
                wantedStars > 0 || v.state.type === 'police' ? (!flash ? 3.2 : 0.2) : 0.2;
            }
          }

          // Update Enemies & Telegraphed Enemy Shots
          let aliveEnemies = 0;
          for (const e of enemies) {
            if (!e.actor.isDead) aliveEnemies++;
            const aggro =
              wantedStars > 0 ||
              Math.hypot(playerX - e.actor.x, playerZ - e.actor.z) < 38;
            const ai = stepEnemyAI(e.actor, playerX, playerZ, dt, aggro);

            if (e.actor.isDead) {
              // KO topple transition
              const k = 1 - e.actor.koTimer / 0.45;
              e.rig.group.rotation.x = k * (Math.PI / 2);
              e.rig.group.position.set(e.actor.x, 0.15, e.actor.z);
              (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
              e.rig.group.visible = e.actor.koTimer > 0.02;
              continue;
            }

            e.rig.group.position.set(e.actor.x, 0, e.actor.z);
            e.rig.group.rotation.y = e.actor.angle;

            // Telegraph ring visible before enemy shoots
            const telMat = e.telegraphRing.material as THREE.MeshBasicMaterial;
            e.telegraphRing.position.set(e.actor.x, 0.06, e.actor.z);
            telMat.opacity = e.actor.telegraphTimer > 0.02 ? 0.85 : 0;

            if (ai.fireShot) {
              sound.playGunshot('pistol');
              spawnTracer(e.actor.x, 1.35, e.actor.z, playerX, 1.2, playerZ);
              // Hit probability drops if player is driving fast
              const hitChance = drivingVehicle && Math.abs(drivingVehicle.speed) > 12 ? 0.28 : 0.72;
              if (Math.random() < hitChance) {
                const dmg = 8;
                if (armor > 0) {
                  const absorbed = Math.min(armor, dmg * 0.7);
                  armor -= absorbed;
                  health -= dmg - absorbed;
                } else {
                  health -= dmg;
                }
                trauma = Math.min(1, trauma + 0.28);
                emitBurst(playerX, 1.2, playerZ, 8, 0xf43f5e, 6);
                if (health <= 0 && !gameoverTriggered) {
                  health = 0;
                  gameoverTriggered = true;
                  const finalSnap: HudSnapshot = {
                    health: 0,
                    armor: Math.round(armor),
                    cash,
                    wantedLevel: wantedStars,
                    isDriving: Boolean(drivingVehicle),
                    vehicleName: drivingVehicle?.name || '',
                    vehicleSpeedMph: Math.round(Math.abs(drivingVehicle?.speed || 0) * 3.1),
                    nearbyVehicleName: null,
                    district: getDistrictName(playerX, playerZ),
                    missionProgressText: curMission ? curMission.title : 'Free Roam',
                    ammoInClip: weaponRef.current.ammo,
                    totalAmmo: weaponRef.current.maxAmmo,
                    kills,
                    missionsCompleted,
                    outcome: 'wasted',
                    elapsedSec,
                  };
                  callbacksRef.current.onGameOver(finalSnap);
                }
              }
            }
          }

          // Check active mission completion
          if (
            curMission &&
            !curMission.completed &&
            checkMissionReached(playerX, playerZ, curMission.targetX, curMission.targetZ, aliveEnemies, 9.5)
          ) {
            cash += curMission.reward;
            missionsCompleted += 1;
            wantedHeat = Math.max(0, wantedHeat - 40);
            sound.playCash();
            emitBurst(curMission.targetX, 1.5, curMission.targetZ, 24, 0x10b981, 11);
            callbacksRef.current.onMissionComplete(curMission);
          }

          // Update player character walk gait
          playerRig.group.position.set(playerX, 0, playerZ);
          playerRig.group.rotation.y = playerAngle;
          const swing = Math.sin(gaitPhase) * 0.65;
          playerRig.leftLeg.rotation.x = swing;
          playerRig.rightLeg.rotation.x = -swing;
          playerRig.leftArm.rotation.x = -swing * 0.6;
          playerRig.rightArm.rotation.x = swing * 0.35;

          // Smooth third-person chase camera with speed-based FOV & trauma shake
          const camDist = drivingVehicle ? 11.5 : 8.2;
          const camHeight = drivingVehicle ? 5.2 : 4.2;
          const targetFov = drivingVehicle
            ? 62 + Math.min(18, Math.abs(drivingVehicle.speed) * 0.52)
            : 60;
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
          camera.updateProjectionMatrix();

          const behindX = drivingVehicle ? playerX - Math.sin(playerAngle) * camDist : playerX;
          const behindZ = drivingVehicle ? playerZ - Math.cos(playerAngle) * camDist : playerZ + camDist;
          _camGoal.set(behindX, camHeight, behindZ);

          const dampAlpha = 1 - Math.exp(-10 * dt);
          camera.position.lerp(_camGoal, dampAlpha);

          _lookGoal.set(playerX, drivingVehicle ? 1.8 : 2.35, playerZ);
          _lookCurrent.lerp(_lookGoal, dampAlpha);

          // Apply decaying trauma*trauma shake
          if (trauma > 0.01) {
            const shake = trauma * trauma * 0.45;
            camera.position.x += (Math.random() - 0.5) * shake;
            camera.position.y += (Math.random() - 0.5) * shake;
          }
          camera.lookAt(_lookCurrent);

          // Throttled HUD & Minimap sync (<= 10Hz)
          if (now - lastHudSync > 100) {
            lastHudSync = now;
            const nearVeh = !drivingVehicle
              ? findNearestVehicle(playerX, playerZ, vehicles.map((v) => v.state), 5.5)
              : null;

            const remainingLabel = curMission
              ? aliveEnemies > 0
                ? `${curMission.title} · Clear ${aliveEnemies} hostile${aliveEnemies > 1 ? 's' : ''}`
                : `${curMission.title} · Enter pink zone`
              : 'Free Roam · Explore Vice Paradise';

            callbacksRef.current.onHudUpdate({
              health: Math.round(health),
              armor: Math.round(armor),
              cash: Math.round(cash),
              wantedLevel: wantedStars,
              isDriving: Boolean(drivingVehicle),
              vehicleName: drivingVehicle?.name || '',
              vehicleSpeedMph: Math.round(Math.abs(drivingVehicle?.speed || 0) * 3.1),
              nearbyVehicleName: nearVeh?.name || null,
              district: getDistrictName(playerX, playerZ),
              missionProgressText: remainingLabel,
              ammoInClip: weaponRef.current.ammo,
              totalAmmo: weaponRef.current.maxAmmo,
              kills,
              missionsCompleted,
              outcome: null,
              elapsedSec,
            });

            drawMinimap(playerX, playerZ, playerAngle, curMission);
          }
        }
      }

      // Update pooled particles & tracers (even during brief hitstop)
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = particles[i];
        if (!p.active) {
          _dummy.position.set(0, -100, 0);
          _dummy.scale.setScalar(0.001);
        } else {
          p.life -= dt;
          if (p.life <= 0) {
            p.active = false;
            _dummy.position.set(0, -100, 0);
            _dummy.scale.setScalar(0.001);
          } else {
            p.vy -= 18 * dt;
            p.x += p.vx * dt;
            p.y = Math.max(0.1, p.y + p.vy * dt);
            p.z += p.vz * dt;
            const s = (p.life / p.maxLife) * 1.1;
            _dummy.position.set(p.x, p.y, p.z);
            _dummy.scale.setScalar(s);
          }
        }
        _dummy.updateMatrix();
        particleMesh.setMatrixAt(i, _dummy.matrix);
        particleMesh.setColorAt(i, p.color);
      }
      particleMesh.instanceMatrix.needsUpdate = true;
      if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

      for (let i = tracers.length - 1; i >= 0; i--) {
        tracers[i].life -= dt;
        if (tracers[i].life <= 0) {
          scene.remove(tracers[i].mesh);
          tracers.splice(i, 1);
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onBlur);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      resizeObserver.disconnect();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="vice-world-3d"
      className="fixed inset-0 w-full h-full bg-[#080b14]"
    />
  );
};
