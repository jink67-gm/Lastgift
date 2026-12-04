// 벙어리장갑 씌우기: 손 모양이 어색한 인물 에셋(지우)에 민재 에셋의 벙어리장갑(장갑·엄지·소맷부리)을 본떠 씌운다.
// 민재 장갑 그물을 손 뼈 기준 자리로 옮겨 한 번만 만들고(색만 바꿔), 씌울 인물의 손 크기에 맞춰 손 뼈에 단다.
// 원래 손(손 뼈에 주로 붙은 정점)은 손 가운데로 조금 오므려 장갑 밖으로 삐져나오지 않게 한다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Models } from './models';

type Side = 'L' | 'R';
const donorCache = new Map<Side, { glove: THREE.BufferGeometry; mitt: THREE.Box3 } | null>();

/** 민재 장갑(손 뼈 기준 좌표). glove = 장갑+엄지+소맷부리, mitt = 소맷부리를 뺀 장갑 부분의 상자 */
function donorGlove(models: Models, side: Side): { glove: THREE.BufferGeometry; mitt: THREE.Box3 } | null {
  if (donorCache.has(side)) return donorCache.get(side)!;
  const donor = models.clone('minjae');
  let out: { glove: THREE.BufferGeometry; mitt: THREE.Box3 } | null = null;
  if (donor) {
    donor.updateMatrixWorld(true);
    const hand = donor.getObjectByName(`Hand${side}`);
    if (hand) {
      const inv = hand.matrixWorld.clone().invert();
      const parts: THREE.BufferGeometry[] = [];
      const mitt = new THREE.Box3();
      const v = new THREE.Vector3();
      donor.traverse((o) => {
        const m = o as THREE.SkinnedMesh;
        if (!m.isSkinnedMesh) return;
        const name = (m.material as THREE.Material).name;
        const kind = [`Mitten${side} pigment`, `Thumb${side} pigment`, `Cuff${side} pigment`].indexOf(name);
        if (kind < 0) return;
        const src = m.geometry;
        const pos = new Float32Array(src.attributes.position!.count * 3);
        for (let i = 0; i < src.attributes.position!.count; i++) {
          m.getVertexPosition(i, v); // 쉬는 자세 그대로(뼈 변형 포함)
          v.applyMatrix4(m.matrixWorld).applyMatrix4(inv);
          pos.set([v.x, v.y, v.z], i * 3);
          if (kind < 2) mitt.expandByPoint(v);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        if (src.index) g.setIndex(src.index.clone());
        parts.push(g);
      });
      if (parts.length) {
        const glove = mergeGeometries(parts)!;
        glove.computeVertexNormals();
        out = { glove, mitt };
      }
    }
  }
  donorCache.set(side, out);
  return out;
}

/** 손 뼈에 주로 붙은 정점들(손 뼈 기준 좌표의 상자). 그리고 그 정점들을 손 가운데로 오므린다(한 번만) */
function handBoxAndTuck(model: THREE.Object3D, hand: THREE.Object3D, tuck: number): THREE.Box3 {
  const box = new THREE.Box3();
  const inv = hand.matrixWorld.clone().invert();
  const v = new THREE.Vector3();
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    const bi = m.skeleton.bones.indexOf(hand as THREE.Bone);
    if (bi < 0) return;
    const g = m.geometry;
    const si = g.attributes.skinIndex!, sw = g.attributes.skinWeight!, pos = g.attributes.position!;
    const ids: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === bi) w += sw.getComponent(i, k);
      if (w > 0.5) ids.push(i);
    }
    if (!ids.length) return;
    // 복제본끼리 그물을 함께 쓴다: 오므리기 전 상자를 기억해 두고, 오므리기는 한 번만
    const done = (g.userData.tucked ??= {}) as Record<string, THREE.Box3>;
    if (done[hand.name]) {
      box.union(done[hand.name]!);
      return;
    }
    const own = new THREE.Box3();
    for (const i of ids) {
      m.getVertexPosition(i, v);
      own.expandByPoint(v.applyMatrix4(m.matrixWorld).applyMatrix4(inv));
    }
    box.union(own);
    done[hand.name] = own;
    const c = new THREE.Vector3();
    for (const i of ids) c.add(v.fromBufferAttribute(pos, i));
    c.divideScalar(ids.length);
    for (const i of ids) {
      v.fromBufferAttribute(pos, i).sub(c).multiplyScalar(tuck).add(c);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
  });
  return box;
}

/** 인물 모델 두 손에 벙어리장갑을 씌운다(모델은 쉬는 자세일 때 부른다) */
export function addMittens(models: Models, model: THREE.Object3D, color: string, o: { tuck?: number; fit?: number } = {}): void {
  model.updateMatrixWorld(true);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  for (const side of ['L', 'R'] as const) {
    const hand = model.getObjectByName(`Hand${side}`);
    const d = donorGlove(models, side);
    if (!hand || !d) continue;
    const hb = handBoxAndTuck(model, hand, o.tuck ?? 0.72);
    if (hb.isEmpty()) continue;
    const hs = hb.getSize(new THREE.Vector3()), ms = d.mitt.getSize(new THREE.Vector3());
    // 손을 다 덮도록 가장 많이 늘려야 하는 축에 맞춘 고른 배율
    const k = Math.max(hs.x / ms.x, hs.y / ms.y, hs.z / ms.z) * (o.fit ?? 1.08);
    const mesh = new THREE.Mesh(d.glove, mat);
    mesh.name = `mitten${side}`;
    mesh.scale.setScalar(k);
    mesh.position.copy(hb.getCenter(new THREE.Vector3())).sub(d.mitt.getCenter(new THREE.Vector3()).multiplyScalar(k));
    mesh.castShadow = true;
    hand.add(mesh);
  }
}
