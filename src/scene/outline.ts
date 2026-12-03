// 대상 윤곽: 요정이 지금 행동하면 집거나 잡을 물건(손이 닿는 거리)의 테두리를 그 요정의 모자 색으로 은은하게 빛낸다.
// 물건 모양 그대로 조금 부풀린 복제를 뒷면만 그린다(뒤집은 껍질 방식). 얇은 테 + 넓고 옅은 빛 두 겹으로
// 그려 테두리가 빛나 보이고, 빛은 천천히 숨 쉬듯 밝아졌다 어두워진다. 판정과 무관.
import * as THREE from 'three';

export interface Outline {
  group: THREE.Group;
  /** color가 null이면 숨긴다 */
  set(color: string | null): void;
}

const RIM = 0.95;
const GLOW = 0.38;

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
  const shell = (m: THREE.Mesh, t: number, mat: THREE.Material, order: number) => {
    const geo = m.geometry.clone();
    geo.computeBoundingBox();
    // 메시 자기 중심에서 부풀린다(바닥이 아니라 가운데 기준으로 고르게)
    const c = geo.boundingBox!.getCenter(new THREE.Vector3());
    const size = geo.boundingBox!.getSize(new THREE.Vector3());
    const s = new THREE.Vector3(1 + (2 * t) / Math.max(size.x, 0.05), 1 + (2 * t) / Math.max(size.y, 0.05), 1 + (2 * t) / Math.max(size.z, 0.05));
    geo.translate(-c.x, -c.y, -c.z);
    geo.scale(s.x, s.y, s.z);
    geo.translate(c.x, c.y, c.z);
    const sh = new THREE.Mesh(geo, mat);
    sh.matrixAutoUpdate = false;
    sh.matrix.copy(inv).multiply(m.matrixWorld); // target 기준 자리
    sh.renderOrder = order;
    sh.raycast = () => {};
    return sh;
  };
  const meshes: THREE.Mesh[] = [];
  target.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !o.userData.flat) meshes.push(m);
  });
  for (const m of meshes) {
    group.add(shell(m, thickness * 2.8, glow, 3));
    group.add(shell(m, thickness, rim, 4));
  }
  // 숨 쉬듯 밝기(보일 때만 그려지므로 그릴 때마다 시간으로 맞춘다)
  const first = group.children[0];
  if (first) first.onBeforeRender = () => {
    const k = 0.5 + 0.5 * Math.sin(performance.now() / 1000 * 4.2);
    rim.opacity = RIM * (0.75 + 0.25 * k);
    glow.opacity = GLOW * (0.45 + 0.55 * k);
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
