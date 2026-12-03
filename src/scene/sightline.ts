// 들키지 않기 검사(시험용): 사람 눈에서 요정 몸 여러 곳(엉덩이·머리·모자 끝·두 손)까지 광선을 쏘아,
// 가리는 것(occluders 안 보이는 그물) 없이 닿는 곳이 하나라도 있으면 그 요정은 보인 것이다.
import * as THREE from 'three';

export interface Watcher {
  root: THREE.Object3D;
  height: number;
}

/** 사람 눈높이: 머리 뼈가 있으면 그 자리, 없으면(기본 도형) 지금 자세의 맨 위에서 조금 아래 */
export function eyeOf(v: Watcher, out = new THREE.Vector3()): THREE.Vector3 {
  v.root.updateMatrixWorld(true);
  const hb = v.root.getObjectByName('Head');
  if (hb) return hb.getWorldPosition(out).add(new THREE.Vector3(0, 0.1, 0));
  const bx = new THREE.Box3().setFromObject(v.root);
  return out.copy(v.root.position).setY(bx.max.y - v.height * 0.1);
}

/** 요정 몸에서 볼 곳(뼈 자리). three.js는 뼈 이름의 '.'을 지운다(Hand.L → HandL) */
export function elfPoints(elf: THREE.Object3D): THREE.Vector3[] {
  elf.updateMatrixWorld(true);
  const pts: THREE.Vector3[] = [];
  for (const n of ['Hips', 'Head', 'HandL', 'HandR']) {
    const b = elf.getObjectByName(n);
    if (b) pts.push(b.getWorldPosition(new THREE.Vector3()));
  }
  const head = elf.getObjectByName('Head');
  if (head) pts.push(head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.35, 0))); // 모자 끝(뼈는 크기가 달라 월드 높이로)
  if (!pts.length) pts.push(elf.position.clone().setY(elf.position.y + 0.6));
  return pts;
}

/** 그물만 보는 광선(점·선은 거르고, 판(Sprite) 계산에 쓸 사진기를 둔다) */
function sightRay(): THREE.Raycaster {
  const r = new THREE.Raycaster();
  r.params.Points.threshold = 0;
  r.params.Line.threshold = 0;
  r.camera = new THREE.PerspectiveCamera();
  return r;
}

/** 눈 하나에서 점 하나가 가리는 것 없이 보이나 */
export function clearLine(eye: THREE.Vector3, p: THREE.Vector3, occluders: THREE.Object3D[], ray = sightRay()): boolean {
  const d = new THREE.Vector3().subVectors(p, eye);
  const len = d.length();
  ray.set(eye, d.normalize());
  ray.far = len;
  return ray.intersectObjects(occluders, true).every((x) => !(x.object as THREE.Mesh).isMesh || !x.object.visible);
}

/** 요정마다: 보이는 사람(또는 따로 준 눈 자리) 중 누구라도 그 요정을 볼 수 있나 */
export function elvesSeen(elves: THREE.Object3D[], watchers: Watcher[], occluders: THREE.Object3D[], extraEyes: THREE.Vector3[] = []): boolean[] {
  for (const o of occluders) o.updateMatrixWorld(true);
  const eyes = [...watchers.filter((v) => v.root.visible).map((v) => eyeOf(v)), ...extraEyes];
  const ray = sightRay();
  return elves.map((e) => {
    const pts = elfPoints(e);
    return eyes.some((eye) => pts.some((q) => clearLine(eye, q, occluders, ray)));
  });
}
