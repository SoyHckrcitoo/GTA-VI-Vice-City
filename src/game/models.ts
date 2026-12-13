import * as THREE from 'three';
import { createBuildingFacadeTexture } from './textures';
import { BuildingCollider } from './simulation';

export interface CharacterRig {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  torso: THREE.Mesh;
}

export function createCharacterRig(
  shirtHex: number,
  pantsHex: number,
  hairHex: number,
  shadowTex: THREE.CanvasTexture,
  hasWeapon = true,
): CharacterRig {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a07b, roughness: 0.65 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.85 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.55 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });

  // Legs (pivoted near hip y=0.85)
  const legGeo = new THREE.BoxGeometry(0.24, 0.75, 0.24);
  legGeo.translate(0, -0.375, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.16, 0.82, 0);
  leftLeg.castShadow = true;

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.16, 0.82, 0);
  rightLeg.castShadow = true;

  // Shoes
  const shoeGeo = new THREE.BoxGeometry(0.26, 0.14, 0.34);
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(0, -0.75, 0.04);
  leftLeg.add(leftShoe);

  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0, -0.75, 0.04);
  rightLeg.add(rightShoe);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.34), shirtMat);
  torso.position.set(0, 1.18, 0);
  torso.castShadow = true;

  // Head + Hair
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.36), skinMat);
  head.position.set(0, 1.75, 0);
  head.castShadow = true;

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.42), hairMat);
  hair.position.set(0, 1.9, -0.03);

  const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.14), hairMat);
  backHair.position.set(0, 1.74, -0.16);
  group.add(backHair);

  // Arms
  const armGeo = new THREE.BoxGeometry(0.18, 0.65, 0.18);
  armGeo.translate(0, -0.28, 0);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.42, 1.46, 0);
  leftArm.castShadow = true;

  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.42, 1.46, 0);
  rightArm.castShadow = true;

  if (hasWeapon) {
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.25 });
    const gunBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.42), gunMat);
    gunBarrel.position.set(0, -0.52, 0.22);
    rightArm.add(gunBarrel);
  }

  // Contact shadow disc
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.6, depthWrite: false }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;

  group.add(leftLeg, rightLeg, torso, head, hair, leftArm, rightArm, shadowPlane);
  return { group, leftLeg, rightLeg, leftArm, rightArm, torso };
}

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  frontLeftWheel: THREE.Mesh;
  frontRightWheel: THREE.Mesh;
  policeRedLight?: THREE.Mesh;
  policeBlueLight?: THREE.Mesh;
}

export function createVehicleMesh(
  type: 'sports' | 'muscle' | 'police' | 'suv',
  bodyHex: number,
  shadowTex: THREE.CanvasTexture,
): VehicleRig {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: bodyHex,
    metalness: 0.55,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const trimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8, metalness: 0.2 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.85,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });
  const headlightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 1.8 });
  const taillightMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 });

  const isSuv = type === 'suv';
  const bodyH = isSuv ? 0.72 : 0.54;
  const cabinH = isSuv ? 0.62 : 0.48;
  const cabinLen = isSuv ? 2.6 : 1.95;

  // Lower chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.24, 4.35), trimMat);
  chassis.position.y = 0.42;
  chassis.castShadow = true;

  // Primary sculpted body
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.02, bodyH, 4.25), bodyMat);
  body.position.y = 0.42 + bodyH * 0.5 + 0.05;
  body.castShadow = true;
  body.receiveShadow = true;

  // Cabin + glass
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.74, cabinH, cabinLen), glassMat);
  cabin.position.set(0, body.position.y + bodyH * 0.5 + cabinH * 0.45, -0.2);
  cabin.castShadow = true;

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.09, cabinLen - 0.12), bodyMat);
  roof.position.set(0, cabin.position.y + cabinH * 0.5, -0.2);

  // Spoiler on sports cars
  if (type === 'sports') {
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.08, 0.34), trimMat);
    spoiler.position.set(0, body.position.y + bodyH * 0.5 + 0.26, -1.9);
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.14), trimMat);
    strutL.position.set(-0.6, body.position.y + bodyH * 0.5 + 0.12, -1.9);
    const strutR = strutL.clone();
    strutR.position.x = 0.6;
    group.add(spoiler, strutL, strutR);
  }

  // Headlights (+Z front) & Taillights (-Z rear)
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.08), headlightMat);
  hlL.position.set(-0.68, body.position.y + 0.06, 2.13);
  const hlR = hlL.clone();
  hlR.position.x = 0.68;

  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.08), taillightMat);
  tlL.position.set(-0.65, body.position.y + 0.08, -2.13);
  const tlR = tlL.clone();
  tlR.position.x = 0.65;

  // Police roof lightbar & white doors
  let policeRedLight: THREE.Mesh | undefined;
  let policeBlueLight: THREE.Mesh | undefined;
  if (type === 'police') {
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
    const whiteBand = new THREE.Mesh(new THREE.BoxGeometry(2.05, bodyH * 0.85, 1.8), doorMat);
    whiteBand.position.set(0, body.position.y, -0.1);
    group.add(whiteBand);

    policeRedLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.14, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xff0033, emissive: 0xff0033, emissiveIntensity: 2.0 }),
    );
    policeRedLight.position.set(-0.34, roof.position.y + 0.12, -0.15);

    policeBlueLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.14, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x0088ff, emissive: 0x0088ff, emissiveIntensity: 2.0 }),
    );
    policeBlueLight.position.set(0.34, roof.position.y + 0.12, -0.15);

    group.add(policeRedLight, policeBlueLight);
  }

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.26, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.28, 12);
  rimGeo.rotateZ(Math.PI / 2);

  const makeWheel = (wx: number, wz: number) => {
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.position.set(wx, 0.38, wz);
    wheel.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wheel.add(rim);
    group.add(wheel);
    return wheel;
  };

  const frontLeftWheel = makeWheel(-0.98, 1.32);
  const frontRightWheel = makeWheel(0.98, 1.32);
  const rearLeftWheel = makeWheel(-0.98, -1.32);
  const rearRightWheel = makeWheel(0.98, -1.32);

  // Contact shadow disc
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 5.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;

  group.add(chassis, body, cabin, roof, hlL, hlR, tlL, tlR, shadowPlane);
  return {
    group,
    wheels: [frontLeftWheel, frontRightWheel, rearLeftWheel, rearRightWheel],
    frontLeftWheel,
    frontRightWheel,
    policeRedLight,
    policeBlueLight,
  };
}

export function createArtDecoBuilding(b: BuildingCollider, maxAnisotropy: number): THREE.Group {
  const group = new THREE.Group();
  const { map, emissiveMap } = createBuildingFacadeTexture(b.colorHex, b.neonHex, maxAnisotropy);

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    emissive: 0xffffff,
    emissiveMap,
    emissiveIntensity: 0.72,
    roughness: 0.58,
    metalness: 0.15,
  });

  const width = b.halfW * 2;
  const depth = b.halfD * 2;
  const mainTower = new THREE.Mesh(new THREE.BoxGeometry(width, b.height, depth), wallMat);
  mainTower.position.y = b.height / 2;
  mainTower.castShadow = true;
  mainTower.receiveShadow = true;
  group.add(mainTower);

  // Rooftop stepped Art Deco penthouse / crown
  const crownMat = new THREE.MeshStandardMaterial({
    color: b.colorHex,
    roughness: 0.45,
    metalness: 0.25,
  });
  const crown = new THREE.Mesh(new THREE.BoxGeometry(width * 0.65, 3.2, depth * 0.65), crownMat);
  crown.position.y = b.height + 1.6;
  crown.castShadow = true;
  group.add(crown);

  // Neon rooftop trim ring
  const neonMat = new THREE.MeshStandardMaterial({
    color: b.neonHex,
    emissive: b.neonHex,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const neonRim = new THREE.Mesh(new THREE.BoxGeometry(width * 0.68, 0.35, depth * 0.68), neonMat);
  neonRim.position.y = b.height + 3.2;
  group.add(neonRim);

  // Spire on tall skyscrapers
  if (b.style === 'skyscraper') {
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.45, 7, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 }),
    );
    spire.position.y = b.height + 6.5;
    group.add(spire);
  }

  group.position.set(b.x, 0, b.z);
  return group;
}

export function createPalmTreeGroup(): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65, side: THREE.DoubleSide });

  // Segmented slightly curved trunk
  const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 3.2, 8), trunkMat);
  seg1.position.y = 1.6;
  seg1.rotation.z = 0.05;
  seg1.castShadow = true;

  const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, 3.2, 8), trunkMat);
  seg2.position.set(-0.18, 4.6, 0);
  seg2.rotation.z = 0.08;
  seg2.castShadow = true;

  group.add(seg1, seg2);

  // Crown of 6 arched fronds
  const frondGeo = new THREE.BoxGeometry(0.55, 0.08, 2.8);
  frondGeo.translate(0, 0, 1.35);
  for (let i = 0; i < 6; i++) {
    const frond = new THREE.Mesh(frondGeo, frondMat);
    frond.position.set(-0.3, 6.1, 0);
    frond.rotation.y = (i / 6) * Math.PI * 2;
    frond.rotation.x = 0.28 + (i % 2) * 0.12;
    frond.castShadow = true;
    group.add(frond);
  }

  return group;
}
