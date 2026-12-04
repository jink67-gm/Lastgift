// 벙어리장갑 씌우기: 손 모양이 어색한 인물 에셋(지우)에 민재 에셋의 벙어리장갑(장갑·엄지·소맷부리)을 본떠 씌운다.
// 민재 장갑 그물(뜨개 무늬·고무단 그대로)을 키에 비례한 같은 크기·같은 방향으로 손 뼈에 달고, 무늬 그림은 색만 바꿔 칠한다.
// 원래 손(손 뼈에 주로 붙은 정점)은 손 가운데로 조금 오므려 장갑 밖으로 삐져나오지 않게 한다.
import * as THREE from 'three';
import type { Models } from './models';

type Side = 'L' | 'R';
type Part = { geo: THREE.BufferGeometry; mat: THREE.Material; cuff: boolean };
/** 민재 장갑 조각(모델 높이를 1로 맞춘, 손목을 원점에 둔 몸 기준 좌표)과 팔뚝 방향 */
type Donor = { parts: Part[]; dir: THREE.Vector3 };
const donorCache = new Map<Side, Donor | null>();
/** 팔뚝 축으로 장갑을 더 돌리는 각(도, 오른손 기준·왼손은 거울) — 개발 비교 화면에서 바꿔 본다 */
export const mittenTune = { roll: 0, tuck: 0.35, wave: 140 };

/** 팔뚝 방향(아래팔 뼈 → 손 뼈, 모델 기준) */
function forearmDir(root: THREE.Object3D, hand: THREE.Object3D): THREE.Vector3 {
  const inv = root.matrixWorld.clone().invert();
  const h = hand.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
  const e = (hand.parent ?? hand).getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
  return h.sub(e).normalize();
}

function modelHeight(root: THREE.Object3D): number {
  return new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).y || 1;
}

function donorGlove(models: Models, side: Side): Donor | null {
  if (donorCache.has(side)) return donorCache.get(side)!;
  const donor = models.clone('minjae');
  let out: Donor | null = null;
  const hand = donor?.getObjectByName(`Hand${side}`);
  if (donor && hand) {
    donor.updateMatrixWorld(true);
    const H = modelHeight(donor);
    const inv = donor.matrixWorld.clone().invert();
    const wrist = hand.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    const parts: Part[] = [];
    const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
    donor.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      const kind = [`Mitten${side} pigment`, `Thumb${side} pigment`, `Cuff${side} pigment`].indexOf(mat.name);
      if (kind < 0) return;
      const src = m.geometry, cnt = src.attributes.position!.count;
      const toRoot = inv.clone().multiply(m.matrixWorld);
      nm.getNormalMatrix(toRoot);
      const pos = new Float32Array(cnt * 3), nor = new Float32Array(cnt * 3);
      for (let i = 0; i < cnt; i++) {
        m.getVertexPosition(i, v); // 쉬는 자세 그대로(뼈 변형 포함)
        v.applyMatrix4(toRoot).sub(wrist).divideScalar(H);
        pos.set([v.x, v.y, v.z], i * 3);
        if (src.attributes.normal) {
          n.fromBufferAttribute(src.attributes.normal as THREE.BufferAttribute, i).applyMatrix3(nm).normalize();
          nor.set([n.x, n.y, n.z], i * 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      if (src.attributes.normal) g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      else g.computeVertexNormals();
      for (const a of ['uv', 'color'] as const) if (src.attributes[a]) g.setAttribute(a, src.attributes[a]!.clone());
      if (src.index) g.setIndex(src.index.clone());
      parts.push({ geo: g, mat, cuff: kind === 2 });
    });
    if (parts.length) out = { parts, dir: forearmDir(donor, hand) };
  }
  donorCache.set(side, out);
  return out;
}

/** 뜨개 무늬 그림의 밝기만 살려 새 색으로 칠한다(무늬 결은 그대로, 색만 바뀐다) */
const tintCache = new Map<string, THREE.Texture>();
function tintMap(map: THREE.Texture | null, color: string): THREE.Texture | null {
  const img = map?.image as CanvasImageSource & { width: number; height: number } | undefined;
  if (!map || !img || typeof document === 'undefined') return null;
  const key = `${map.uuid}|${color}`;
  if (tintCache.has(key)) return tintCache.get(key)!;
  const w = Math.min(img.width, 1024), h = Math.min(img.height, 1024);
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const cx = cv.getContext('2d');
  if (!cx) return null;
  cx.drawImage(img, 0, 0, w, h);
  const d = cx.getImageData(0, 0, w, h), px = d.data;
  let sum = 0;
  for (let i = 0; i < px.length; i += 4) sum += 0.3 * px[i]! + 0.59 * px[i + 1]! + 0.11 * px[i + 2]!;
  const mean = sum / (px.length / 4) || 1;
  const c = new THREE.Color(color).convertLinearToSRGB();
  for (let i = 0; i < px.length; i += 4) {
    const l = (0.3 * px[i]! + 0.59 * px[i + 1]! + 0.11 * px[i + 2]!) / mean;
    const f = Math.min(1.25, 0.35 + 0.65 * l); // 무늬 대비를 조금 눌러 밝은 색에서도 얼룩지지 않게
    px[i] = Math.min(255, c.r * 255 * f);
    px[i + 1] = Math.min(255, c.g * 255 * f);
    px[i + 2] = Math.min(255, c.b * 255 * f);
  }
  cx.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = map.flipY;
  t.wrapS = map.wrapS;
  t.wrapT = map.wrapT;
  t.anisotropy = 4;
  tintCache.set(key, t);
  return t;
}

function tinted(src: THREE.Material, color: string): THREE.Material {
  const m = (src as THREE.MeshStandardMaterial).clone();
  const t = tintMap(m.map, color);
  if (t) {
    m.map = t;
    m.color.set('#ffffff');
  } else {
    m.map = null;
    m.color.set(color);
  }
  m.vertexColors = false;
  return m;
}

/** 손 뼈(와 손가락 뼈)에 주로 붙은 정점들을 손 가운데로 오므린다(복제본끼리 그물을 함께 쓰므로 한 번만) */
function tuckHand(model: THREE.Object3D, hand: THREE.Object3D, tuck: number): void {
  const v = new THREE.Vector3();
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    const bis = new Set<number>();
    hand.traverse((b) => {
      const i = m.skeleton.bones.indexOf(b as THREE.Bone);
      if (i >= 0) bis.add(i);
    });
    if (!bis.size) return;
    const g = m.geometry;
    const done = (g.userData.tucked ??= {}) as Record<string, boolean>;
    if (done[hand.name]) return;
    done[hand.name] = true;
    const si = g.attributes.skinIndex!, sw = g.attributes.skinWeight!, pos = g.attributes.position!;
    const ids: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (bis.has(si.getComponent(i, k))) w += sw.getComponent(i, k);
      if (w > 0.5) ids.push(i);
    }
    if (!ids.length) return;
    const c = new THREE.Vector3();
    for (const i of ids) c.add(v.fromBufferAttribute(pos, i));
    c.divideScalar(ids.length);
    for (const i of ids) {
      v.fromBufferAttribute(pos, i).sub(c).multiplyScalar(tuck).add(c);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
  });
}

/**
 * 인물 모델 두 손에 민재 벙어리장갑(장갑·엄지·고무단 소맷부리)을 씌운다(모델은 쉬는 자세일 때 부른다).
 * 크기는 키에 비례해 민재 것과 같게, 방향은 팔뚝 방향을 맞춰 민재가 낀 모양 그대로.
 * 장갑·엄지는 color, 소맷부리는 cuff 색으로 뜨개 무늬를 살려 다시 칠한다.
 */
export function addMittens(models: Models, model: THREE.Object3D, color: string, o: { cuff?: string; tuck?: number; size?: number; roll?: number } = {}): void {
  model.updateMatrixWorld(true);
  const H = modelHeight(model) * (o.size ?? 1);
  const inv = model.matrixWorld.clone().invert();
  for (const side of ['L', 'R'] as const) {
    const hand = model.getObjectByName(`Hand${side}`);
    const d = donorGlove(models, side);
    if (!hand || !d) continue;
    tuckHand(model, hand, o.tuck ?? mittenTune.tuck);
    // 몸 기준 좌표의 장갑(민재 팔뚝 방향 → 이 인물 팔뚝 방향으로 돌려, 손목에 놓는다)
    const turn = new THREE.Quaternion().setFromUnitVectors(d.dir, forearmDir(model, hand));
    const wrist = hand.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    const place = new THREE.Matrix4().compose(wrist, turn, new THREE.Vector3(H, H, H));
    // 모델 기준 → 손 뼈 기준(손 뼈에 달아 함께 움직이게)
    const toHand = hand.matrixWorld.clone().invert().multiply(model.matrixWorld).multiply(place);
    const glove = new THREE.Group();
    glove.name = `mitten${side}`;
    toHand.decompose(glove.position, glove.quaternion, glove.scale);
    const roll = (o.roll ?? mittenTune.roll) * (side === 'R' ? 1 : -1);
    if (roll) {
      // 손 뼈 기준의 팔뚝 축(손목 원점을 지나는)으로 돌린다: 엄지가 향하는 쪽을 맞춘다
      const axis = forearmDir(model, hand).transformDirection(model.matrixWorld);
      const hq = hand.getWorldQuaternion(new THREE.Quaternion()).invert();
      axis.applyQuaternion(hq).normalize();
      const r = new THREE.Quaternion().setFromAxisAngle(axis, THREE.MathUtils.degToRad(roll));
      glove.quaternion.premultiply(r);
      glove.position.applyQuaternion(r);
    }
    for (const p of d.parts) {
      const mesh = new THREE.Mesh(p.geo, tinted(p.mat, p.cuff ? (o.cuff ?? shade(color, 0.62)) : color));
      mesh.castShadow = true;
      glove.add(mesh);
    }
    hand.add(glove);
  }
}

function shade(color: string, k: number): string {
  return '#' + new THREE.Color(color).multiplyScalar(k).getHexString();
}

/**
 * 손 흔들기 동작의 손목 비틀기를 고친다: 지우 에셋의 Wave는 손을 들 때 손바닥이 뒤집혀 장갑 엄지가 바깥을 향한다.
 * 그 동작의 손 뼈 회전에 뼈 길이 축(Y) 둘레로 deg만큼 더 비틀어, 손을 들면 엄지가 몸(얼굴) 쪽을 향하게 한다.
 * (손은 장갑 속이라 손목만 돌아 보인다. 동작은 모델끼리 함께 쓰므로 한 번만 고친다)
 */
export function twistWaveHand(clips: THREE.AnimationClip[], deg = mittenTune.wave): void {
  const clip = clips.find((c) => c.name === 'Wave');
  if (!clip || clip.userData?.mittenTwist !== undefined || !deg) return;
  clip.userData = { ...(clip.userData ?? {}), mittenTwist: deg };
  for (const side of ['L', 'R'] as const) {
    const tr = clip.tracks.find((t) => t.name === `Hand${side}.quaternion`);
    if (!tr) continue;
    const tw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(deg * (side === 'R' ? 1 : -1)));
    const q = new THREE.Quaternion();
    for (let i = 0; i < tr.values.length; i += 4) {
      q.fromArray(tr.values, i).multiply(tw).toArray(tr.values, i);
    }
  }
}
