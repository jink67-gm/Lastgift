import * as THREE from 'three';
/**
 * 눈 위 발자국(모든 장 공용). 걸어간 거리만큼 좌우 번갈아 찍고, 오래된 것부터 덮어 쓴다.
 * onSnow: 그 자리가 눈 덮인 땅인가(돌 디딤판·실내·계단 위면 찍지 않는다)
 */
/** 발자국이 옅어지기 시작하는 때·사라지는 때(찍힌 뒤 초) */
export const FADE_FROM = 3;
export const FADE_TO = 6;

export function createSnowTracks(onSnow: (p: { x: number; z: number }) => boolean = () => true) {
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 80;
  const ctx = canvas.getContext('2d')!;
  // Shallow, two-piece boot impression with a lip of displaced powder.
  for (const [y, rx, ry] of [[29, 17, 22], [58, 13, 11]] as const) {
    for (const [offset, color] of [[2, '#e7eff9'], [0, '#8c9bb3']] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(24 + offset, y + offset, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const capacity = 512;
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.25, 0.42),
    new THREE.MeshStandardMaterial({ map, transparent: true, opacity: 0.82, depthWrite: false, roughness: 1 }), capacity);
  // 발자국은 찍힌 뒤 FADE_FROM초부터 옅어져 FADE_TO초에 사라진다(눈이 덮는 느낌). 자국마다 찍힌 시각을 들고 셰이더에서 흐린다
  const born = new THREE.InstancedBufferAttribute(new Float32Array(capacity).fill(-1e6), 1);
  born.setUsage(THREE.DynamicDrawUsage);
  mesh.geometry.setAttribute('aBorn', born);
  const uNow = { value: 0 };
  const clock0 = performance.now();
  const nowSec = () => (performance.now() - clock0) / 1000;
  (mesh.material as THREE.MeshStandardMaterial).onBeforeCompile = (sh) => {
    sh.uniforms.uNow = uNow;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aBorn;\nuniform float uNow;\nvarying float vFade;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFade = 1.0 - smoothstep(${FADE_FROM.toFixed(1)}, ${FADE_TO.toFixed(1)}, uNow - aBorn);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= vFade;');
  };
  mesh.onBeforeRender = () => {
    uNow.value = nowSec();
  };
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const stamp = new THREE.Object3D();
  stamp.rotation.order = 'YXZ';
  stamp.rotation.x = -Math.PI / 2;
  const walkers = new Map<string, { x: number; z: number; remainder: number; side: number }>();
  let next = 0;
  return {
    mesh,
    forget(id: string) { walkers.delete(id); },
    reset() { walkers.clear(); mesh.count = next = 0; },
    walk(id: string, x: number, z: number, crouching: boolean) {
      const prev = walkers.get(id);
      if (!prev || Math.hypot(x - prev.x, z - prev.z) > 3) {
        walkers.set(id, { x, z, remainder: 0, side: 1 });
        return;
      }
      const dx = x - prev.x, dz = z - prev.z;
      const distance = Math.hypot(dx, dz);
      if (!distance) return;
      const stride = crouching ? 0.37 : 0.52;
      const ux = dx / distance, uz = dz / distance;
      let along = Math.max(0, stride - prev.remainder);
      while (along <= distance) {
        const foot = { x: prev.x + ux * along + uz * prev.side * 0.105, z: prev.z + uz * along - ux * prev.side * 0.105 };
        if (onSnow(foot)) {
          stamp.position.set(foot.x, 0.018, foot.z);
          stamp.rotation.y = Math.atan2(-ux, -uz) + prev.side * 0.07;
          stamp.updateMatrix();
          mesh.setMatrixAt(next, stamp.matrix);
          mesh.instanceMatrix.needsUpdate = true;
          born.setX(next, nowSec());
          born.needsUpdate = true;
          mesh.count = Math.min(mesh.count + 1, capacity);
          next = (next + 1) % capacity;
        }
        prev.side *= -1;
        along += stride;
      }
      prev.remainder = distance + stride - along;
      prev.x = x;
      prev.z = z;
    },
  };
}
