// 2장 수선집 장면(직접 제작 기본 도형): 뒤뜰 · 덧문 · 반입 통로 · 작업실 · 작업대와 빨간 코트.
// 판정은 src/core/sewing.ts가 한다. 여기서는 그 상태를 그리기만 한다.
import * as THREE from 'three';
import type { Models } from './models';
import { kenneyProp } from './kenney';
import { CH2 } from '../data/chapter2';
import { alleyHouse, berm, contactShadow, ribbon, edgeFence, roundedBox, stoneWall } from './plazaDressing';
import { createVillageTree } from './villageTree';
import { townLamp } from './plaza';
import { warmPool } from './winterLight';

const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

function mesh(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  return o;
}

export interface Chapter2View {
  root: THREE.Group;
  /** 덧문 열림(0 닫힘 ~ 1 열림)을 부드럽게 따라간다 */
  update(
    dt: number,
    s: { doorOpen: boolean; latched: boolean; reveal: 'hidden' | 'glimpse' | 'open'; delivered: boolean; timeSec: number; seeThrough: boolean; gateOpen: boolean; cartParked: boolean; benchReady: boolean },
  ): void;
}

export function createChapter2(models: Models): Chapter2View {
  const root = new THREE.Group();

  const staticBoxes = new Map<THREE.Material, THREE.Mesh[]>();
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, parent = root) => {
    const part = mesh(unitBox, m, x, y, z);
    part.scale.set(w, h, d);
    if (parent === root && !m.transparent) {
      const parts = staticBoxes.get(m) ?? [];
      parts.push(part);
      staticBoxes.set(m, parts);
    } else parent.add(part);
    return part;
  };
  const snow = mat('#ebf1fb');
  const timber = mat('#67463b');
  const iron = mat('#303d44');

  const ground = mesh(new THREE.PlaneGeometry(140, 140), snow, 0, -0.012);
  ground.rotation.x = -Math.PI / 2;
  root.add(ground);

  // The houses share a street frontage. Footpaths join each door to the plaza road.
  const laneCanvas = document.createElement('canvas');
  laneCanvas.width = 128; laneCanvas.height = 256;
  const paint = laneCanvas.getContext('2d')!;
  const packed = paint.createLinearGradient(0, 0, 128, 0);
  for (const [position, alpha] of [[0, 0], [0.1, 0.55], [0.24, 0.94], [0.76, 0.94], [0.9, 0.55], [1, 0]] as const) {
    packed.addColorStop(position, `rgba(153,170,188,${alpha})`);
  }
  paint.fillStyle = packed; paint.fillRect(0, 0, 128, 256);
  for (const x of [34, 92]) {
    paint.fillStyle = 'rgba(111,130,152,0.38)'; paint.fillRect(x, 0, 2, 256);
    paint.fillStyle = 'rgba(237,241,245,0.44)'; paint.fillRect(x + 2, 0, 1, 256);
  }
  const laneTexture = new THREE.CanvasTexture(laneCanvas);
  laneTexture.colorSpace = THREE.SRGBColorSpace;
  laneTexture.wrapT = THREE.RepeatWrapping;
  const laneSurface = mat('#ffffff', { map: laneTexture, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const road = (width: number, ...points: [number, number][]) => {
    const surface = mesh(ribbon(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), width, 8, 0.006), laneSurface);
    root.add(surface);
  };
  road(5.1, [-31, 25], [-17, 25], [-7.4, 25.5], [1, 26], [8, 28], [13, 34]);
  road(3.3, [-7.4, 25.5], [-7.1, 18], [-7.2, 10], [-7.5, 2], [-12, -8]);
  for (const z of [4, 13, 21.5]) {
    root.add(alleyHouse(models, { x: -11.8, z, rotY: Math.PI / 2, scale: 0.94 }));
    road(1.7, [-9.1, z], [-8.2, z], [-7.2, z + 0.2]);
    root.add(edgeFence(models, { x: -8.5, z: z - 3.7 }, { x: -8.5, z: z - 1 }, 0.55));
  }
  road(2.2, [8, 28], [9, 20], [12, 14], [14, 5], [18, -2]);
  // Tree clusters follow the outside bank of the forest road.
  for (let i = 0; i < 24; i++) {
    const z = -13 + (i % 12) * 3.65 + Math.sin(i * 2);
    const x = 13.8 + (27 - z) * 0.21 + Math.floor(i / 12) * 4.1 + Math.sin(i * 1.7);
    const tree = kenneyProp(models, i % 3 ? 'treeSnowA' : 'treeSnowB', 2.0 + 0.85 * (1 + Math.sin(i * 5)));
    if (tree) { tree.position.set(x, 0, z); root.add(tree); }
  }
  road(3.5, [2, 26.2], [2.6, 23.5], [1.2, 22.3], [0.52, 21], [0.52, 19.2], [0.5, 17], [0, 15], [0.4, 13], [2.2, 11]);
  for (const x of [-6.65, 6.65]) {
    const wall = stoneWall(10.6, 0.42, 0.35, x > 0 ? 17 : 19);
    wall.position.set(x, 0, -6.3);
    wall.rotation.y = Math.PI / 2;
    root.add(wall);
  }

  // The outdoor approach continues under the door as a stone threshold.
  const pavers = ['#9c9ca3', '#a8a5a4', '#b4b1ad'].map((color) => mat(color));
  for (let row = 0; row < 19; row++) {
    const z = -1.78 + row * 0.68;
    const center = 2.25 * THREE.MathUtils.smoothstep(z, 4.2, 10.1);
    for (let col = -1; col <= 1; col++) {
      const x = center + col * 0.65 + 0.07 * Math.sin(row * 2.7 + col);
      box(0.61, 0.028, 0.63, pavers[(row + col + 1) % pavers.length]!, x, 0.003, z)
        .rotation.y = Math.sin(row * 2.3 + col) * 0.06;
    }
  }

  // The village lane continues from the plaza into the delivery yard.
  // Raised granite setts catch the lamplight where snow has worn off the lane.
  for (let row = 0; row < 23; row++) {
    const z = 11.45 + row * 0.66;
    const x = z < 15 ? 2.15 * (1 - THREE.MathUtils.smoothstep(z, 11, 15))
      : 0.5 * THREE.MathUtils.smoothstep(z, 15, 17) + 2.1 * THREE.MathUtils.smoothstep(z, 20.8, 24);
    for (let col = -1; col <= 1; col++) {
      if ((row * 7 + col) % 5 === 0 || Math.abs(z - CH2.relayBay.z) < 1.25) continue;
      box(0.46, 0.026, 0.38, pavers[(row + col + 1) % 3]!, x + col * 0.54, 0.008, z + 0.08 * Math.sin(row + col))
        .rotation.y = 0.12 * Math.sin(row + col);
    }
  }
  for (const [x, z] of [[-4.8, 23.5], [4.8, 13.1]] as const) {
    const lamp = townLamp();
    lamp.scale.setScalar(0.53);
    lamp.position.set(x, 0, z);
    root.add(lamp);
  }
  // Repeat the lit plaza tree at the bend, beyond the walkable verge.
  const plazaTree = createVillageTree();
  plazaTree.scale.setScalar(0.47);
  plazaTree.position.set(-4.7, 0, 26.8);
  root.add(plazaTree);
  const [dock, terrace] = CH2.alleyWalls;
  const boards = mat('#8c6950'), planks = mat('#b48c69'), wheelRim = mat('#46505a');
  const ropeColor = mat('#e7c58d'), parcels = [mat('#4a786c'), mat('#ab6e58'), mat('#c6a475')];
  // A low loading platform ends in a parked parcel trolley at the alley mouth.
  const deckWidth = dock.w - 2;
  const deckX = dock.x - 1;
  for (const dx of [-0.4, 0.4]) for (const dz of [-0.7, 0.7]) {
    box(0.22, 0.39, 0.23, timber, deckX + deckWidth * dx, 0.2, dock.z + dz);
  }
  for (let i = 0; i < 7; i++) box(deckWidth, 0.14, 0.25, i % 2 ? boards : planks,
    deckX, 0.43, dock.z + (i - 3) * 0.27);
  const trolleyX = dock.x + deckWidth / 2;
  box(1.73, 0.14, 1.3, boards, trolleyX, 0.58, dock.z);
  for (const dx of [-0.57, 0.57]) for (const dz of [-0.68, 0.68]) {
    const wheel = mesh(new THREE.TorusGeometry(0.235, 0.055, 6, 14), wheelRim, trolleyX + dx, 0.295, dock.z + dz);
    root.add(wheel);
    for (let i = 0; i < 3; i++) box(0.42, 0.035, 0.045, planks, wheel.position.x, 0.295, wheel.position.z).rotation.z = i * Math.PI / 3;
  }
  for (const dz of [-0.56, 0.56]) box(0.09, 0.86, 0.09, iron, trolleyX - 0.8, 0.97, dock.z + dz);
  box(0.09, 0.09, 1.21, boards, trolleyX - 0.8, 1.37, dock.z);
  for (const [i, x, z, y, w, h, d] of [
    [0, deckX - 0.6, dock.z, 0.5, 1.45, 0.77, 1.18],
    [1, deckX + 0.71, dock.z + 0.24, 0.5, 0.94, 0.54, 0.87],
    [2, trolleyX - 0.24, dock.z, 0.65, 1.03, 0.62, 0.96],
    [0, trolleyX - 0.32, dock.z - 0.07, 1.27, 0.76, 0.33, 0.57],
  ] as const) {
    box(w, h, d, parcels[i]!, x, y + h / 2, z);
    box(0.085, h + 0.012, d + 0.012, ropeColor, x, y + h / 2, z);
    box(w + 0.014, h + 0.015, 0.068, ropeColor, x, y + h / 2, z);
  }
  root.add(berm([{x: terrace.x - terrace.w / 2 + 0.5, z: terrace.z}, {x: 6, z: terrace.z}], terrace.d, 0.82, 10));
  for (const z of [terrace.z - terrace.d / 2, terrace.z + terrace.d / 2]) {
    const wall = stoneWall(terrace.w, 0.64, 0.21, Math.round(z));
    wall.position.set(terrace.x, 0, z); root.add(wall);
  }
  const end = stoneWall(terrace.d, 0.64, 0.21, 21);
  end.position.set(terrace.x - terrace.w / 2, 0, terrace.z);
  end.rotation.y = Math.PI / 2; root.add(end);
  const bay = CH2.relayBay;
  const stripes = mat('#ddaa58');
  for (const side of [-1, 1]) {
    box(0.09, 0.025, 2.45, stripes, bay.x + side * 1.24, 0.024, bay.z);
    for (let i = -1; i <= 1; i++) box(0.51, 0.025, 0.09, stripes, bay.x + i * 0.9, 0.024, bay.z + side * 1.18);
  }
  const gate = CH2.laneGate;
  for (const side of [-1, 1]) {
    const foundation = stoneWall(4.65, 0.48, 0.36, side + 4);
    foundation.position.set(side * 3.675, 0, gate.z);
    root.add(foundation);
    const verge = stoneWall(11.4, 0.52, 0.42, side + 8);
    verge.position.set(side * 6.12, 0, 21.05);
    verge.rotation.y = Math.PI / 2;
    root.add(verge);
    for (const y of [0.61, 0.93]) box(4.65, 0.12, 0.12, timber, side * 3.675, y, gate.z);
    for (const x of [1.46, 2.95, 4.45, 5.9]) {
      box(0.2, 1.17, 0.24, timber, x * side, 0.585, gate.z);
      box(0.26, 0.075, 0.29, snow, x * side, 1.16, gate.z);
    }
  }
  const laneGate = new THREE.Group();
  laneGate.position.set(-gate.halfGap, 0, gate.z);
  for (let x = 0.14; x < gate.halfGap * 2; x += 0.2) box(0.132, 0.94, 0.09, timber, x, 0.55, 0, laneGate);
  for (const y of [0.31, 0.82]) box(gate.halfGap * 2, 0.12, 0.14, timber, gate.halfGap, y, 0, laneGate);
  root.add(laneGate);
  const controlMetal = mat('#d8a34e', { metalness: 0.35 });
  box(0.15, 0.9, 0.15, iron, gate.control.x, 0.45, gate.control.z);
  const gateLever = mesh(new THREE.BoxGeometry(0.09, 0.38, 0.09), controlMetal, gate.control.x, 1, gate.control.z);
  root.add(gateLever);
  gateLever.rotation.z = 0.45;

  // Staggered floorboards and a low foundation tie the workroom to the passage.
  const floor = ['#ab7955', '#b4845e', '#bc8b66', '#a87450'].map((color) => mat(color));
  box(12, 0.12, 10, timber, 0, -0.059, -7);
  for (let row = 0; row < 19; row++) {
    const z = -11.737 + row * (10 / 19);
    const joints = row % 2 ? [-6, -4, -0.15, 3.7, 6] : [-6, -2.1, 1.95, 6];
    for (let i = 1; i < joints.length; i++) {
      const left = joints[i - 1]!, right = joints[i]!;
      box(right - left - 0.016, 0.025, 0.51, floor[(row + i) % floor.length]!, (left + right) / 2, 0, z);
    }
  }

  const occluders: THREE.MeshStandardMaterial[] = [];
  const fadeable = (color: string) => {
    const material = mat(color, { transparent: true });
    occluders.push(material);
    return material;
  };
  const plaster = mat('#bf9276');
  const siding = mat('#a47b68');
  const frontPlaster = fadeable('#bf9276');
  const frontSiding = fadeable('#a47b68');
  const frontTrim = fadeable('#67463b');
  const frontGlass = fadeable('#ffd399');
  frontGlass.emissive.set('#ffad64');
  frontGlass.emissiveIntensity = 0.7;

  for (const side of [-1, 1]) {
    const x = side * 3.475;
    box(5.05, 3.45, 0.3, frontPlaster, x, 1.725, 2);
    box(5.05, 0.38, 0.37, frontSiding, x, 0.19, 2);
    box(5.05, 0.13, 0.39, frontTrim, x, 3.39, 2);
    box(0.18, 3.45, 0.38, frontTrim, side * 5.9, 1.725, 2);
    const wx = side * 3.25;
    box(1.62, 1.43, 0.08, frontTrim, wx, 2.07, 2.18);
    box(1.39, 1.2, 0.06, frontGlass, wx, 2.07, 2.23);
    box(0.065, 1.2, 0.075, frontTrim, wx, 2.07, 2.25);
    box(1.42, 0.07, 0.075, frontTrim, wx, 2.08, 2.25);
    box(1.77, 0.12, 0.24, frontSiding, wx, 1.33, 2.22);

    // The enclosed side bays match the collision footprints beside the passage.
    // Interior view cuts the service bays at the sill while preserving their footprint.
    box(4.7, 0.42, 4, siding, side * 3.65, 0.21, 0);
    box(4.7, 3.03, 4, frontPlaster, side * 3.65, 1.935, 0);
    box(4.62, 0.036, 3.94, floor[1]!, side * 3.65, 0.43, 0);
    box(0.22, side > 0 ? 0.6 : 2.75, 10, siding, side * 5.89, side > 0 ? 0.3 : 1.375, -7);
    if (side > 0) box(0.22, 2.15, 10, frontPlaster, 5.89, 1.675, -7);
  }
  box(12, 2.75, 0.24, plaster, 0, 1.375, -11.88);
  box(12, 0.22, 0.29, timber, 0, 0.13, -11.83);
  box(12.05, 0.1, 0.29, timber, 0, 2.76, -11.86);
  for (const x of [-2.6, 2.6]) {
    const pane = mat('#546881', { emissive: '#1d3152', emissiveIntensity: 0.5 });
    box(1.68, 1.19, 0.1, timber, x, 1.95, -11.72);
    box(1.48, 0.99, 0.12, pane, x, 1.95, -11.66);
    box(0.051, 1.01, 0.13, timber, x, 1.95, -11.62);
    box(1.5, 0.056, 0.13, timber, x, 1.94, -11.62);
    box(1.78, 0.09, 0.22, timber, x, 1.38, -11.63);
  }
  box(CH2.door.halfGap * 2, 1.1, 0.31, frontPlaster, 0, 2.9, 2);

  // Dress the props to the size of their blockers so the carry route stays readable.
  for (const c of CH2.walls) {
    if (c.kind === 'circle') {
      box(0.24, 2.16, 0.24, timber, c.x, 1.08, c.z);
      box(0.4, 0.14, 0.4, snow, c.x, 2.18, c.z);
    } else if (c.kind === 'box' && c.z > 4 && c.z < 12 && c.x < 0) {
      // Covered wicker hampers for incoming repairs.
      const wicker = mat('#916d4d'), band = mat('#66523f'), canvas = mat('#7a9088');
      for (const dz of [-0.68, 0.68]) {
        box(1.6, 0.86, 1.22, wicker, c.x, 0.5, c.z + dz);
        for (let row = 0; row < 6; row++) box(1.64, 0.038, 1.25, band, c.x, 0.18 + row * 0.14, c.z + dz);
        for (const dx of [-0.6, 0, 0.6]) box(0.038, 0.87, 1.26, wicker, c.x + dx, 0.5, c.z + dz);
        box(1.7, 0.12, 1.3, canvas, c.x, 0.98, c.z + dz).rotation.z = dz * 0.04;
        const loop = mesh(new THREE.TorusGeometry(0.115, 0.029, 6, 12), band, c.x + 0.83, 0.75, c.z + dz);
        loop.rotation.y = Math.PI / 2; root.add(loop);
      }
    } else if (c.kind === 'box' && c.z > 4 && c.z < 12) {
      box(c.hx * 2, 1.36, c.hz * 2, siding, c.x, 0.68, c.z);
      for (let i = -4; i <= 4; i++) box(0.035, 1.28, 0.03, timber, c.x + i * 0.31, 0.66, c.z + c.hz);
      box(1.26, 1.2, 0.08, timber, c.x, 0.64, c.z + c.hz + 0.04);
      const face = c.z + c.hz + 0.085;
      for (let board = -2; board <= 2; board++) {
        box(0.022, 1.12, 0.02, siding, c.x + board * 0.22, 0.64, face);
      }
      for (const y of [0.31, 0.97]) {
        box(1.24, 0.09, 0.07, timber, c.x, y, face + 0.036);
        box(0.27, 0.05, 0.04, iron, c.x - 0.52, y, face + 0.077);
      }
      box(0.15, 0.2, 0.032, iron, c.x + 0.41, 0.69, face + 0.02);
      const pull = mesh(new THREE.TorusGeometry(0.062, 0.016, 6, 12), iron, c.x + 0.41, 0.65, face + 0.058);
      root.add(pull);
      box(3.04, 0.18, 2.22, timber, c.x, 1.43, c.z);
      box(2.91, 0.14, 2.1, snow, c.x, 1.57, c.z);
    }
  }

  for (const x of [-6.45, 6.45]) {
    for (const y of [0.48, 0.9]) box(0.12, 0.15, 10.2, timber, x, y, 7.1);
    for (let z = 2.1; z <= 12.2; z += 1.25) {
      box(0.23, 1.35, 0.23, timber, x, 0.67, z);
      box(0.3, 0.09, 0.3, snow, x, 1.37, z);
    }
    root.add(berm([{ x: x * 1.07, z: 4.1 }, { x: x * 1.07, z: 12.8 }], 2.2, 0.42, x > 0 ? 6 : 9));
  }
  // Snow behind the starting gate blends into the lane instead of ending at the play bounds.
  root.add(berm([{ x: -6.2, z: 12.8 }, { x: -1.2, z: 12.8 }], 1.6, 0.42, 14));
  root.add(berm([{ x: 4.6, z: 12.9 }, { x: 6.4, z: 12.9 }], 1.6, 0.37, 23));
  const dryer = CH2.dryingRack;
  const enamel = mat('#53776e');
  for (const side of [-1, 1]) {
    const x = dryer.x + side * (dryer.w / 2 - 0.09);
    box(0.12, 1.43, 0.12, enamel, x, 0.75, dryer.z);
    box(0.19, 0.13, dryer.d, enamel, x, 0.1, dryer.z);
  }
  box(dryer.w, 0.08, 0.09, enamel, dryer.x, 1.45, dryer.z);
  for (let n = 0; n < 5; n++) {
    const x = dryer.x + (n - 2) * 0.95;
    const textile = mat(['#ae8575', '#818fa4', '#b9b59d'][n % 3]!, { side: THREE.DoubleSide });
    const geo = new THREE.PlaneGeometry(0.78, 0.85 + 0.11 * (n % 2), 12, 5);
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) pos.setZ(i, 0.06 * Math.cos(pos.getX(i) * 19 + n));
    geo.computeVertexNormals();
    root.add(mesh(geo, textile, x, 1.06, dryer.z + 0.06));
    for (const offset of [-0.28, 0.28]) box(0.046, 0.14, 0.09, planks, x + offset, 1.45, dryer.z + 0.06);
  }


  // The left leaf stays propped open. The right leaf carries the floor bolt and pull handle.
  const panelW = CH2.door.halfGap;
  const hinges = [-1, 1].map(side => {
    const hinge = new THREE.Group();
    hinge.position.set(side * panelW, 0, CH2.door.z);
    const x = -side * panelW / 2;
    box(panelW - 0.03, 2.1, 0.11, mat('#648159'), x, 1.05, 0, hinge);
    for (const y of [0.46, 1.65]) box(panelW - 0.065, 0.115, 0.15, mat('#4f6b45'), x, y, 0, hinge);
    hinge.rotation.y = side < 0 ? 1.58 : 0;
    root.add(hinge);
    return hinge;
  });
  const movingLeaf = hinges[1]!;
  const pullX = 0.21 - panelW;
  box(0.13, 0.27, 0.04, iron, pullX, 1.06, 0.073, movingLeaf);
  const pull = mesh(new THREE.TorusGeometry(0.087, 0.022, 8, 16), controlMetal, pullX, 1.06, 0.12);
  movingLeaf.add(pull);
  const boltX = CH2.latch.x - panelW;
  for (const y of [0.13, 0.32]) box(0.16, 0.083, 0.064, iron, boltX, y, -0.081, movingLeaf);
  const bolt = new THREE.Group();
  const boltRod = mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.37, 10), controlMetal, boltX, 0, -0.13);
  bolt.add(boltRod);
  box(0.13, 0.048, 0.048, controlMetal, boltX + 0.055, 0.14, -0.144, bolt);
  bolt.position.y = 0.2;
  movingLeaf.add(bolt);
  const frameMat = mat('#4a3324');
  for (const side of [-1, 1]) box(0.12, 2.4, 0.4, frameMat, side * (panelW + 0.06), 1.2, CH2.door.z);
  box(panelW * 2 + 0.26, 0.15, 0.4, frameMat, 0, 2.35, CH2.door.z);

  // 문 앞 받침대(쉼터)
  const st = CH2.stand;
  const standG = new THREE.Group();
  standG.position.set(st.x, 0, st.z);
  const cleat = mat('#d4a674');
  const standShadow = contactShadow(2.35, 1.23, 0.48);
  standShadow.position.set(st.x, 0.025, st.z);
  root.add(standShadow);
  for (const x of [-0.8, 0.8]) box(0.19, 0.37, st.d, timber, x, 0.185, 0, standG);
  for (const z of [-0.3, 0, 0.3]) box(st.w, 0.1, 0.285, cleat, 0, 0.42, z, standG);
  for (const x of [-0.9, 0.9]) box(0.08, 0.08, st.d, iron, x, 0.4, 0, standG);
  root.add(standG);
  const indoorStand = standG.clone();
  indoorStand.position.set(CH2.indoorStand.x, 0, CH2.indoorStand.z);
  indoorStand.rotation.y = Math.PI / 2;
  indoorStand.scale.x = CH2.indoorStand.d / st.w;
  indoorStand.scale.z = CH2.indoorStand.w / st.d;
  root.add(indoorStand);

  // 작업실: 작업대 + 빨간 코트 걸이 + 기다리는 옷들 + 따뜻한 불빛
  const b = CH2.bench;
  const bench = new THREE.Group();
  bench.position.set(b.x, 0, b.z);
  const varnish = mat('#bd8658', { roughness: 0.65 });
  const drawer = mat('#9a684c');
  const brass = mat('#c39853', { metalness: 0.55, roughness: 0.38 });
  bench.add(mesh(roundedBox(b.w, 0.1, b.d), varnish, 0, 0.72, 0));
  box(b.w - 0.14, 0.22, b.d - 0.16, timber, 0, 0.57, 0, bench);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = mesh(roundedBox(0.12, 0.64, 0.12), timber, sx * (b.w / 2 - 0.11), 0.32, sz * (b.d / 2 - 0.11));
      leg.rotation.z = sx * 0.045;
      bench.add(leg);
    }
    box(0.54, 0.15, 0.065, drawer, sx * 0.31, 0.58, b.d / 2 - 0.044, bench);
    bench.add(mesh(new THREE.TorusGeometry(0.046, 0.009, 7, 12), brass, sx * 0.31, 0.568, b.d / 2));
  }
  box(b.w - 0.18, 0.095, 0.11, timber, 0, 0.22, -0.29, bench);
  root.add(bench);
  // Two felt-lined wooden supports mark where the crate should sit.
  const pad = mat('#355558');
  const guide = mat('#547972');
  for (const x of [-0.51, 0.51]) {
    box(0.24, 0.067, 0.92, cleat, x, 0.803, 0, bench);
    box(0.21, 0.016, 0.75, pad, x, 0.844, 0, bench);
    for (const z of [-0.424, 0.424]) box(0.26, 0.048, 0.082, guide, x, 0.847, z, bench);
  }

  const rack = new THREE.Group();
  rack.position.set(CH2.coat.x, 0, CH2.coat.z);
  rack.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 6), mat('#3b3f4a'), -0.7, 0.95, 0));
  rack.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 6), mat('#3b3f4a'), 0.7, 0.95, 0));
  const bar = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), mat('#3b3f4a'), 0, 1.85, 0);
  bar.rotation.z = Math.PI / 2;
  rack.add(bar);
  // 빨간 코트(소매가 긴 아이 코트): 몸통 + 긴 소매 둘
  const coatMat = mat('#d0282e', { emissive: '#5a0a0c', emissiveIntensity: 0.3 });
  const coat = new THREE.Group();
  const coatShape = new THREE.Shape();
  coatShape.moveTo(-0.17, 0.39);
  coatShape.quadraticCurveTo(0, 0.28, 0.17, 0.39);
  coatShape.lineTo(0.33, 0.27);
  coatShape.lineTo(0.31, 0.02);
  coatShape.lineTo(0.4, -0.41);
  coatShape.quadraticCurveTo(0, -0.48, -0.4, -0.41);
  coatShape.lineTo(-0.31, 0.02);
  coatShape.lineTo(-0.33, 0.27);
  coatShape.closePath();
  coat.add(mesh(new THREE.ExtrudeGeometry(coatShape, { depth: 0.092, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.022, bevelSegments: 2 }), coatMat, 0, 1.36, -0.04));
  const seam = mat('#992d34');
  const cuff = mat('#ae3136');
  for (const sx of [-1, 1]) {
    const sleeve = mesh(roundedBox(0.21, 0.72, 0.16), coatMat, sx * 0.385, 1.33, 0);
    sleeve.rotation.z = sx * 0.23;
    coat.add(sleeve);
    const hem = mesh(roundedBox(0.198, 0.072, 0.162), cuff, sx * 0.461, 1.015, 0);
    hem.rotation.z = sleeve.rotation.z;
    coat.add(hem);
    const pocket = mesh(roundedBox(0.13, 0.035, 0.018), seam, sx * 0.22, 1.19, 0.077);
    pocket.rotation.z = sx * 0.36;
    coat.add(pocket);
  }
  coat.add(mesh(new THREE.BoxGeometry(0.028, 0.68, 0.018), seam, 0, 1.37, 0.062));
  for (const y of [1.16, 1.33, 1.5]) {
    coat.add(mesh(new THREE.SphereGeometry(0.024, 8, 6), brass, 0.038, y, 0.079));
  }
  coat.add(mesh(new THREE.TorusGeometry(0.075, 0.011, 6, 12, Math.PI * 1.55), iron, 0, 1.79, 0));
  rack.add(coat);
  // 차례를 기다리는 옷: 바지·점퍼
  const denim = mat('#3d5a8a');
  for (const x of [-0.57, -0.72]) rack.add(mesh(roundedBox(0.15, 0.71, 0.075), denim, x, 1.31, -0.09));
  rack.add(mesh(roundedBox(0.33, 0.62, 0.12), mat('#6b8f5e'), 0.61, 1.43, -0.09));
  root.add(rack);

  const warm = new THREE.PointLight('#ffcf8a', 0, 10, 1.4);
  warm.position.set(0, 2.6, -8.5);
  root.add(warm);
  const lamp = mesh(new THREE.SphereGeometry(0.18, 12, 10), mat('#fff1c2', { emissive: '#ffd98a', emissiveIntensity: 0 }), 0, 2.6, -8.5);
  root.add(lamp);
  const shade = mesh(new THREE.ConeGeometry(0.39, 0.23, 16, 1, true), mat('#526f69', { side: THREE.DoubleSide }), 0, 2.76, -8.5);
  root.add(shade);
  box(0.09, 0.09, 3.35, iron, 0, 2.84, -10.17);
  box(0.27, 0.25, 0.09, timber, 0, 2.63, -11.71);
  box(0.085, 0.31, 0.09, iron, 0, 2.73, -11.63);

  const shelfY = 1.62;
  box(2.34, 0.1, 0.42, timber, -3.58, shelfY, -11.55);
  for (const x of [-4.48, -2.68]) box(0.11, 0.26, 0.29, timber, x, shelfY - 0.15, -11.6);
  for (const [i, color] of ['#a65456', '#536c82', '#d5ad70', '#719085', '#a79a99'].entries()) {
    const spool = mesh(new THREE.CylinderGeometry(0.093, 0.093, 0.26, 14), mat(color), -4.51 + i * 0.43, shelfY + 0.18, -11.47);
    root.add(spool);
    for (const offset of [-0.13, 0.13]) {
      root.add(mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.027, 14), timber, spool.position.x, spool.position.y + offset, spool.position.z));
    }
  }

  // Lamp over the delivery door. The pool spills into the yard.
  box(0.55, 0.12, 0.62, frontTrim, 0, 3.12, 2.47);
  box(0.29, 0.29, 0.29, frontGlass, 0, 2.93, 2.59);
  const entryLight = new THREE.PointLight('#ffd097', 15, 8, 2);
  entryLight.position.set(0, 2.67, 2.74);
  root.add(entryLight);
  const spill = warmPool(2.4);
  spill.position.set(0, 0.023, 3.02);
  root.add(spill);

  const roof = new THREE.Group();
  const roofMat = mat('#694841', { transparent: true });
  const roofSnow = mat('#dce5f0', { transparent: true });
  const run = 6.35, rise = 2.07;
  for (const side of [-1, 1]) {
    const slope = -side * Math.atan2(rise, run);
    box(Math.hypot(run, rise), 0.27, 14.85, roofMat, side * run / 2, 3.49 + rise / 2, -4.91, roof).rotation.z = slope;
    for (let strip = 0; strip < 7; strip++) {
      const z = -11.5 + strip * 2.06;
      const width = 5.05 + 0.56 * Math.sin(strip * 2.17 + side);
      const snowLayer = box(width, 0.17, 2.28, roofSnow, side * width * 0.47, 5.71 - width * 0.153, z, roof);
      snowLayer.rotation.z = slope;
    }
  }
  const gable = new THREE.Shape();
  gable.moveTo(-6.05, 3.42);
  gable.lineTo(6.05, 3.42);
  gable.lineTo(0, 5.52);
  gable.closePath();
  roof.add(mesh(new THREE.ExtrudeGeometry(gable, { depth: 0.18, bevelEnabled: false }), roofMat, 0, 0, 2.04));
  root.add(roof);

  // Old machine, thread and folded fabric occupy the two existing furniture footprints.
  box(2, 0.12, 1.2, timber, -4.4, 0.78, -8.2);
  for (const x of [-5.28, -3.52]) box(0.16, 0.72, 0.94, timber, x, 0.36, -8.2);
  // Cast iron body, flywheel, needle, spool and cloth on the old sewing machine.
  root.add(mesh(roundedBox(1.28, 0.14, 0.55), iron, -4.51, 0.91, -8.26));
  root.add(mesh(roundedBox(0.31, 0.66, 0.37), iron, -4.94, 1.2, -8.26));
  root.add(mesh(roundedBox(1.03, 0.25, 0.36), iron, -4.57, 1.52, -8.26));
  root.add(mesh(roundedBox(0.23, 0.31, 0.3), iron, -4.15, 1.38, -8.26));
  const wheel = mesh(new THREE.TorusGeometry(0.18, 0.038, 8, 18), brass, -5.115, 1.42, -8.26);
  wheel.rotation.y = Math.PI / 2;
  root.add(wheel);
  for (let i = 0; i < 3; i++) {
    box(0.045, 0.31, 0.026, iron, -5.115, 1.42, -8.26).rotation.x = i * Math.PI / 3;
  }
  box(0.018, 0.23, 0.018, brass, -4.15, 1.14, -8.26);
  box(0.13, 0.023, 0.19, brass, -4.15, 1.018, -8.26);
  const redThread = mat('#a6534a');
  root.add(mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.16, 12), redThread, -4.82, 1.72, -8.27));
  for (const y of [1.64, 1.805]) root.add(mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.019, 12), brass, -4.82, y, -8.27));
  const fabric = mesh(roundedBox(0.39, 0.038, 0.49), redThread, -4.13, 0.993, -8.1);
  fabric.rotation.y = -0.15;
  root.add(fabric);

  box(1.6, 1.12, 1.6, timber, 4.4, 0.56, -6.8);
  root.add(mesh(roundedBox(1.68, 0.09, 1.67), varnish, 4.4, 1.14, -6.8));
  for (const y of [0.28, 0.57, 0.86]) {
    root.add(mesh(roundedBox(1.44, 0.24, 0.072), drawer, 4.4, y, -5.978));
    root.add(mesh(new THREE.TorusGeometry(0.067, 0.014, 7, 14), brass, 4.4, y, -5.924));
  }
  for (const [row, color] of ['#b06058', '#607b7d', '#d4b587'].entries()) {
    const folded = mat(color);
    for (let layer = 0; layer < 2; layer++) {
      const linen = mesh(roundedBox(1.17 - row * 0.17, 0.072, 0.83 - row * 0.083), folded,
        4.39 + row * 0.04, 1.22 + (2 * row + layer) * 0.061, -6.8 + layer * 0.04);
      linen.rotation.y = (row - 1) * 0.095;
      root.add(linen);
    }
  }
  const foldColors = ['#935359', '#d9b283', '#6a7f96', '#899381', '#b58c78'].map(color => mat(color));
  const foldedPile = (x: number, y: number, z: number, count: number, seed: number) => {
    for (let i = 0; i < count; i++) {
      const cloth = mesh(roundedBox(0.68 - i * 0.042, 0.088, 0.45 - i * 0.024),
        foldColors[(seed + i) % foldColors.length]!, x + Math.sin(i + seed) * 0.037, y + i * 0.079 + 0.041, z);
      cloth.rotation.y = Math.sin(i * 2 + seed) * 0.15;
      root.add(cloth);
      box(0.37 - i * 0.022, 0.008, 0.028, foldColors[(seed + i + 1) % foldColors.length]!, x, y + i * 0.079 + 0.04, z + 0.223 - i * 0.01);
    }
  };

  // Open intake cubbies, with tagged garment stacks waiting for repairs.
  for (const y of [0.13, 0.7, 1.28]) box(2.33, 0.105, 0.87, varnish, -4.5, y, -11.35);
  for (const x of [-5.62, -4.5, -3.38]) box(0.11, 1.31, 0.86, timber, x, 0.67, -11.35);
  for (const [i, x] of [-5.06, -3.94].entries()) {
    foldedPile(x, 0.183, -11.28, 3, i);
    foldedPile(x, 0.753, -11.27, 4, i + 2);
    foldedPile(x, 1.333, -11.3, 2 + i, i + 1);
    box(0.16, 0.095, 0.014, mat('#e6d2a6'), x + 0.15, 1.45, -11.04).rotation.z = -0.18;
  }

  // Ironing board, folded pressing cloth, and a laundry hamper by the entry.
  const board = mesh(roundedBox(2.15, 0.14, 0.81), mat('#648b85'), 4.5, 1.09, -11.17);
  root.add(board);
  for (const side of [-1, 1]) {
    box(0.11, 1.25, 0.13, iron, 4.5, 0.53, -11.17 + side * 0.25).rotation.z = side * 0.52;
  }
  foldedPile(4.89, 1.16, -11.12, 2, 3);
  box(0.46, 0.055, 0.26, iron, 3.87, 1.19, -11.16);
  root.add(mesh(roundedBox(0.38, 0.12, 0.24), mat('#7b9b9d'), 3.87, 1.25, -11.16));
  box(0.22, 0.07, 0.08, iron, 3.87, 1.36, -11.16);
  const basket = mesh(new THREE.CylinderGeometry(0.37, 0.28, 0.54, 14), mat('#a27c55'), -5.42, 0.29, -4.45);
  root.add(basket);
  const rim = mesh(new THREE.TorusGeometry(0.36, 0.036, 7, 16), timber, -5.42, 0.56, -4.45);
  rim.rotation.x = Math.PI / 2;
  root.add(rim);
  foldedPile(-5.42, 0.49, -4.45, 2, 0);
  foldedPile(4.4, 1.54, -6.8, 2, 2);

  const rug = mat('#834d44');
  box(5.25, 0.02, 3.9, rug, 0, 0.024, -7.6);
  for (const x of [-2.44, 2.44]) box(0.065, 0.006, 3.75, cleat, x, 0.037, -7.6);
  for (const z of [-9.4, -5.8]) box(5, 0.006, 0.065, cleat, 0, 0.037, z);

  const track = mat('#6c5248', { transparent: true, opacity: 0.53, depthWrite: false });
  const bayStop = mat('#6e5442');
  const pullLength = CH2.fabricCart.x - CH2.fabricCart.parkedX;
  for (const dz of [-0.39, 0.39]) {
    box(pullLength + 1.82, 0.006, 0.072, track, CH2.fabricCart.parkedX / 2, 0.042, CH2.fabricCart.z + dz);
    box(0.15, 0.07, 0.22, bayStop, CH2.fabricCart.parkedX - 1.04, 0.055, CH2.fabricCart.z + dz);
  }
  const cart = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  cart.position.set(CH2.fabricCart.x, 0, CH2.fabricCart.z);
  box(2.1, 0.14, 1.14, timber, 0, 0.32, 0, cart);
  for (const z of [-0.54, 0.54]) box(2.1, 0.29, 0.09, varnish, 0, 0.52, z, cart);
  for (const x of [-0.91, 0.91]) {
    for (const z of [-0.39, 0.39]) {
      const wheel = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 12), iron, x, 0.14, z);
      const axle = new THREE.Group();
      axle.position.copy(wheel.position);
      wheel.position.set(0, 0, 0);
      wheel.rotation.x = Math.PI / 2;
      axle.add(wheel);
      box(0.032, 0.24, 0.104, cleat, 0, 0, 0, axle);
      cart.add(axle);
      wheels.push(axle);
    }
  }
  for (const [i, color] of ['#843e47', '#436875', '#ceaa68'].entries()) {
    const roll = mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.42, 14), mat(color), 0.1, 0.59, (i - 1) * 0.34);
    roll.rotation.z = Math.PI / 2;
    cart.add(roll);
  }
  for (const z of [-0.32, 0.32]) box(0.29, 0.064, 0.066, iron, 1.08, 0.67, z, cart);
  box(0.071, 0.07, 0.76, cleat, 1.22, 0.67, 0, cart);
  root.add(cart);

  for (const [material, parts] of staticBoxes) {
    const batch = new THREE.InstancedMesh(unitBox, material, parts.length);
    parts.forEach((part, i) => {
      part.updateMatrix();
      batch.setMatrixAt(i, part.matrix);
    });
    batch.instanceMatrix.needsUpdate = true;
    root.add(batch);
  }

  let doorT = 0;
  return {
    root,
    update(dt, s) {
      const target = s.doorOpen ? 1 : 0;
      doorT += (target - doorT) * (1 - Math.exp(-dt * 8));
      laneGate.rotation.y += ((s.gateOpen ? 1.62 : 0) - laneGate.rotation.y) * (1 - Math.exp(-dt * 8));
      gateLever.rotation.z = s.gateOpen ? -0.45 : 0.45;
      cart.position.x += ((s.cartParked ? CH2.fabricCart.parkedX : CH2.fabricCart.x) - cart.position.x) * (1 - Math.exp(-dt * 5));
      movingLeaf.rotation.y = doorT * 1.52;
      bolt.position.y += ((s.latched ? 0.35 : 0.20) - bolt.position.y) * (1 - Math.exp(-dt * 10));
      for (const wheel of wheels) wheel.rotation.z = -cart.position.x / 0.14;
      guide.color.set(s.benchReady ? '#9ce0ae' : '#547972');
      const want = s.reveal === 'open' ? 0 : s.seeThrough ? 0.14 : 1;
      roofMat.opacity += (want - roofMat.opacity) * (1 - Math.exp(-dt * 4));
      roofSnow.opacity = roofMat.opacity;
      roofMat.depthWrite = roofSnow.depthWrite = roofMat.opacity > 0.95;
      roof.visible = roofMat.opacity > 0.02;
      const lit = s.reveal === 'hidden' ? 0 : 1;
      warm.intensity += (lit * 9 - warm.intensity) * (1 - Math.exp(-dt * 4));
      (lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = warm.intensity / 7;
      coatMat.emissiveIntensity = s.delivered ? 0.6 + Math.sin(s.timeSec * 3) * 0.2 : 0.3;
      const wantWall = s.reveal === 'open' ? 0 : s.seeThrough ? 0.17 : 1;
      for (const m of occluders) {
        m.opacity += (wantWall - m.opacity) * (1 - Math.exp(-dt * 8));
        m.depthWrite = m.opacity > 0.95;
        m.visible = m.opacity > 0.02;
      }
    },
  };
}

/** 체력 막대(운반자 머리 위) */
/** 둥근 막대 모양(가로 w, 세로 h) */
function pill(w: number, h: number): THREE.ShapeGeometry {
  const r = h / 2;
  const sh = new THREE.Shape();
  sh.moveTo(-w / 2 + r, -r);
  sh.lineTo(w / 2 - r, -r);
  sh.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
  sh.lineTo(-w / 2 + r, r);
  sh.absarc(-w / 2 + r, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  return new THREE.ShapeGeometry(sh, 10);
}

/**
 * 체력 막대: 흰 테두리 + 짙은 바깥선 + 짙은 남색 속 → 눈밭·나무·지붕 어느 배경에서도 보인다.
 * 초록 → 절반 아래 노랑 → 25% 아래 주황빨강(깜빡임). 항상 카메라를 본다(호출 쪽에서 회전 복사).
 */
export function createStaminaBar(): { group: THREE.Group; set(v: number, warn: boolean, visible: boolean): void } {
  const group = new THREE.Group();
  const W = 0.95, H = 0.2;
  const ui = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false });
  const outline = new THREE.Mesh(pill(W + 0.1, H + 0.1), ui('#0e1420', 0.85));
  const rim = new THREE.Mesh(pill(W + 0.05, H + 0.05), ui('#ffffff'));
  const bg = new THREE.Mesh(pill(W - 0.02, H - 0.04), ui('#1b2433'));
  const fillMat = ui('#5fd36a');
  const fill = new THREE.Mesh(pill(W - 0.06, H - 0.08), fillMat);
  [outline, rim, bg, fill].forEach((m, i) => {
    m.renderOrder = 10 + i;
    m.position.z = i * 0.001;
    group.add(m);
  });
  const fw = W - 0.06;
  return {
    group,
    set(v, warn, visible) {
      group.visible = visible;
      const k = Math.max(0.04, v / 100);
      fill.scale.x = k;
      fill.position.x = (-fw / 2) * (1 - k);
      const low = warn || v <= 25;
      fillMat.color.set(low ? '#ff6a3d' : v <= 50 ? '#ffd84a' : '#5fd36a');
      fillMat.opacity = low ? 0.65 + 0.35 * Math.abs(Math.sin(performance.now() / 160)) : 1;
    },
  };
}

/** 벙어리장갑 하나(캔버스, 가운데 기준) */
function mitten(g: CanvasRenderingContext2D, x: number, y: number, s: number, body: string, cuff: string, flip: boolean): void {
  g.save();
  g.translate(x, y);
  g.scale(flip ? -s : s, s);
  g.lineWidth = 3;
  g.strokeStyle = '#1b2433';
  g.fillStyle = body;
  g.beginPath();
  g.ellipse(0, -4, 12, 15, 0, 0, Math.PI * 2); // 손바닥
  g.fill();
  g.stroke();
  g.beginPath();
  g.ellipse(-11, 0, 5, 8, -0.6, 0, Math.PI * 2); // 엄지
  g.fill();
  g.stroke();
  g.fillStyle = cuff;
  g.fillRect(-11, 9, 22, 8);
  g.strokeRect(-11, 9, 22, 8);
  g.restore();
}

/** 교대 표시: 손잡이 옆에서 두 손(장갑)이 화살표를 따라 자리를 바꾸는 그림(체력 25% 이하). 흰 둥근 판 + 짙은 테두리 */
export function createSwapSign(): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = c.height = 160;
  const g = c.getContext('2d')!;
  // 판: 바깥 짙은 선 + 흰 바탕 + 노란 안쪽 테
  g.fillStyle = '#1b2433';
  g.beginPath();
  g.arc(80, 76, 70, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(80, 76, 63, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#ffd84a';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(80, 76, 56, 0, Math.PI * 2);
  g.stroke();
  // 판 아래 꼬리(손잡이를 가리킨다)
  g.fillStyle = '#1b2433';
  g.beginPath();
  g.moveTo(68, 140);
  g.lineTo(92, 140);
  g.lineTo(80, 158);
  g.fill();
  // 두 장갑: 지친 손(빨강) ↔ 새 손(초록)
  mitten(g, 54, 82, 1.15, '#e0505a', '#f7f7f7', false);
  mitten(g, 106, 82, 1.15, '#3fae5a', '#f7f7f7', true);
  // 두 장갑 위·아래를 도는 화살표
  g.strokeStyle = '#2f6fd0';
  g.lineWidth = 7;
  g.lineCap = 'round';
  const arrow = (a0: number, a1: number, tip: [number, number], dir: number) => {
    g.beginPath();
    g.arc(80, 78, 40, a0, a1);
    g.stroke();
    g.fillStyle = '#2f6fd0';
    g.beginPath();
    g.moveTo(tip[0], tip[1]);
    g.lineTo(tip[0] - 10 * dir, tip[1] - 9);
    g.lineTo(tip[0] - 10 * dir, tip[1] + 9);
    g.fill();
  };
  arrow(Math.PI * 1.2, Math.PI * 1.8, [118, 50], 1);
  arrow(Math.PI * 0.2, Math.PI * 0.8, [42, 106], -1);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  sp.center.set(0.5, 0.05); // 꼬리 끝이 기준점(손잡이 위)
  sp.scale.set(0.85, 0.85, 1);
  sp.renderOrder = 14;
  sp.visible = false;
  // 살짝 커졌다 작아지며 눈에 띄게
  sp.onBeforeRender = () => {
    const t = performance.now() / 1000;
    const k = 0.85 * (1 + 0.06 * Math.sin(t * 6));
    sp.scale.set(k, k, 1);
    sp.material.rotation = Math.sin(t * 3) * 0.04;
  };
  return sp;
}
