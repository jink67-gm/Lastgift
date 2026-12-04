// 대상 윤곽: 요정이 지금 행동하면 집거나 잡을 물건(손이 닿는 거리)의 테두리를 그 요정의 모자 색으로 은은하게 빛낸다.
// 물건 모양 그대로 조금 부풀린 복제를 뒷면만 그린다(뒤집은 껍질 방식). 얇은 테 + 바로 바깥의 아주 옅은 빛.
// 2026-12-04 사용자: 「사물 빛나는게 너무 어색해 적당히 테두리만 빛나야돼」 → 조각마다 따로 부풀리던 것을(얇은 판자가
// 크게 부풀어 물건 전체를 덮었다) 물건 전체 크기 기준으로 한 번에 부풀리고, 넓은 빛 겹은 좁고 옅게. 판정과 무관.
import * as THREE from 'three';

export interface Outline {
  group: THREE.Group;
  /** color가 null이면 숨긴다 */
  set(color: string | null): void;
}

const RIM = 0.9;
const GLOW = 0.16;

/** target의 메시들을 본떠 윤곽을 만든다. 윤곽은 target 안에 붙어 같이 움직인다 */
export function createOutline(target: THREE.Object3D, thickness = 0.05): Outline {
  const group = new THREE.Group();
  group.name = 'outline';
  const shellMat = (opacity: number) =>
    new THREE.MeshBasicMaterial({ color: '#ffd84a', side: THREE.BackSide, depthWrite: false, transparent: true, opacity, toneMapped: false, fog: false });
  const rim = shellMat(RIM);
  const glow = shellMat(GLOW);
  target.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(target.matrixWorld).invert();
  const meshes: THREE.Mesh[] = [];
  target.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !o.userData.flat) meshes.push(m);
  });
  // 조각들을 target 기준 자리로 옮긴 복제(물건 전체 상자를 함께 잰다)
  const local = meshes.map((m) => m.geometry.clone().applyMatrix4(new THREE.Matrix4().copy(inv).multiply(m.matrixWorld)));
  const box = new THREE.Box3();
  for (const g of local) {
    g.computeBoundingBox();
    box.union(g.boundingBox!);
  }
  const c = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const shell = (src: THREE.BufferGeometry, t: number, mat: THREE.Material, order: number) => {
    // 물건 전체 가운데에서 전체 크기 기준으로 고르게 부풀린다(얇은 조각도 테 두께만큼만 커진다)
    const geo = src.clone();
    geo.translate(-c.x, -c.y, -c.z);
    geo.scale(1 + (2 * t) / Math.max(size.x, 0.05), 1 + (2 * t) / Math.max(size.y, 0.05), 1 + (2 * t) / Math.max(size.z, 0.05));
    geo.translate(c.x, c.y, c.z);
    const sh = new THREE.Mesh(geo, mat);
    sh.renderOrder = order;
    sh.raycast = () => {};
    return sh;
  };
  for (const g of local) {
    group.add(shell(g, thickness * 1.7, glow, 3));
    group.add(shell(g, thickness, rim, 4));
  }
  // 숨 쉬듯 밝기(보일 때만 그려지므로 그릴 때마다 시간으로 맞춘다)
  const first = group.children[0];
  if (first) first.onBeforeRender = () => {
    const k = 0.5 + 0.5 * Math.sin(performance.now() / 1000 * 4.2);
    rim.opacity = RIM * (0.8 + 0.2 * k);
    glow.opacity = GLOW * (0.5 + 0.5 * k);
  };
  group.visible = false;
  target.add(group);
  return {
    group,
    set(color) {
      group.visible = color !== null;
      if (color) {
        rim.color.set(color);
        glow.color.set(color);
      }
    },
  };
}
