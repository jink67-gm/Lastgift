// 눈 내리기: 상자 안에서 천천히 내려오는 눈송이(점 하나 = 눈송이 하나). 상자는 사진기를 따라간다.
// 위에서 내려다보는 놀이 화면(직교)은 화면 중심 둘레, 연출(원근)은 사진기 앞 공간을 채우고 멀수록 작게 그린다.
// 작고 옅게, 바람에 살짝 흔들리며. 눈발 줄이기·낮은 품질이면 수를 줄인다(setCount). 판정과 무관.
import * as THREE from 'three';

const MAX = 600;

export interface Snowfall {
  points: THREE.Points;
  /** 보일 눈송이 수(0이면 끔) */
  setCount(n: number): void;
  /** 화면 중심(땅 위 x, z)과 화면 크기에 맞춰 눈송이를 움직인다. baseY: 눈 상자 바닥 높이(하늘 장면에서 사진기를 따라간다) */
  update(dt: number, cx: number, cz: number, radius: number, baseY?: number): void;
  /** 눈보라(0~1): 눈송이가 커지고 바람에 옆으로 날린다(프롤로그) */
  setStorm(k: number): void;
}

let flakeTex: THREE.CanvasTexture | null = null;
function flake(): THREE.CanvasTexture {
  if (flakeTex) return flakeTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.45, 'rgba(255,255,255,0.85)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 32, 32);
  flakeTex = new THREE.CanvasTexture(c);
  return flakeTex;
}

/** 원근 사진기(연출)에서 눈 상자: 사진기 앞 AHEAD m를 가운데로 가로 ±R, 세로 ±H. 멀수록 작고, 아주 가깝거나 먼 눈송이는 옅게 사라진다 */
const AHEAD = 5;
const R = 5;
const H = 4;
/** 원근 사진기에서 눈송이 실제 크기(m) */
const FLAKE_M = 0.11;
/** 위에서 내려다보는 놀이 화면의 눈 상자 높이(m): 낮을수록 화면에 보이는 눈이 촘촘하다 */
const ORTHO_TOP = 8;

export function createSnowfall(pixelRatio: () => number): Snowfall {
  const pos = new Float32Array(MAX * 3);
  const seed = new Float32Array(MAX); // 흔들림 위상
  const speed = new Float32Array(MAX);
  const scale = new Float32Array(MAX);
  let rnd = 12345;
  const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
  const TOP = 14;
  for (let i = 0; i < MAX; i++) {
    pos[i * 3] = (rand() - 0.5) * 40;
    pos[i * 3 + 1] = rand() * TOP;
    pos[i * 3 + 2] = (rand() - 0.5) * 40;
    seed[i] = rand() * Math.PI * 2;
    speed[i] = 0.7 + rand() * 0.7; // 초당 0.7~1.4 내려온다
    // 눈송이마다 크기가 다르다(작은 것은 멀리 있는 것처럼 옅게): 위에서 내려다보는 화면에도 깊이가 생긴다
    const r = rand();
    scale[i] = 0.6 + 1.1 * r * r;
    speed[i] = speed[i]! * (0.75 + 0.35 * scale[i]!); // 큰(가까운) 눈송이가 조금 빨리 내려온다
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aScale', new THREE.BufferAttribute(scale, 1));
  geo.setDrawRange(0, 0);
  // sizeAttenuation: 원근 사진기에선 멀수록 작게(직교 놀이 사진기에선 three가 알아서 픽셀 크기 그대로)
  const mat = new THREE.PointsMaterial({ map: flake(), size: 6, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false, color: '#ffffff' });
  const uni = { uPersp: { value: 0 }, uMaxPx: { value: 16 }, uFar: { value: AHEAD + R } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uPersp;\nuniform float uMaxPx;\nuniform float uFar;\nattribute float aScale;\nvarying float vFade;')
      .replace('gl_PointSize = size;', 'gl_PointSize = size * aScale;')
      .replace(
        '#include <fog_vertex>',
        `#include <fog_vertex>
        gl_PointSize = min(gl_PointSize, uMaxPx);
        float dz = -mvPosition.z;
        vFade = mix(0.45 + 0.4 * aScale, smoothstep(0.6, 2.2, dz) * (1.0 - smoothstep(uFar * 0.6, uFar, dz)), uPersp);`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.a *= vFade;');
  };
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 20;
  let count = 0;
  let t = 0;
  let storm = 0;
  // 마지막으로 이 눈을 그린 사진기(연출·놀이 사진기가 바뀌어도 그 사진기 기준으로 눈 상자를 둔다)
  let cam: THREE.Camera | null = null;
  points.onBeforeRender = (_r, _s, c) => {
    cam = c;
    const persp = (c as THREE.PerspectiveCamera).isPerspectiveCamera === true;
    uni.uPersp.value = persp ? 1 : 0;
    uni.uMaxPx.value = (persp ? 12 + 4 * storm : 16) * pixelRatio();
    mat.size = persp ? FLAKE_M * (1 + 0.35 * storm) : (7 + 4 * storm) * pixelRatio();
  };
  const camPos = new THREE.Vector3();
  const camDir = new THREE.Vector3();
  /** d를 [-r, r) 안으로 되감는다 */
  const wrap = (d: number, r: number) => ((((d + r) % (2 * r)) + 2 * r) % (2 * r)) - r;
  return {
    points,
    setCount(n) {
      count = Math.max(0, Math.min(MAX, Math.round(n)));
      geo.setDrawRange(0, count);
      points.visible = count > 0;
    },
    setStorm(k) {
      storm = Math.min(1, Math.max(0, k));
    },
    update(dt, cx, cz, radius, baseY = 0) {
      if (!count) return;
      t += dt;
      const wind = 0.12 + 3.2 * storm;
      const fall = 1 + 0.8 * storm;
      // 원근 사진기: 땅 위 화면 중심 대신 사진기 앞 공간을 눈으로 채운다(멀리서 보면 눈이 가운데 뭉치던 것)
      const persp = !!cam && (cam as THREE.PerspectiveCamera).isPerspectiveCamera === true;
      let ox = cx, oy = baseY + ORTHO_TOP / 2, oz = cz, rx = radius, ry = ORTHO_TOP / 2;
      if (persp) {
        cam!.getWorldPosition(camPos);
        cam!.getWorldDirection(camDir);
        ox = camPos.x + camDir.x * AHEAD;
        oy = camPos.y + camDir.y * AHEAD;
        oz = camPos.z + camDir.z * AHEAD;
        rx = R;
        ry = H;
      }
      for (let i = 0; i < count; i++) {
        const k = i * 3;
        let y = pos[k + 1]! - speed[i]! * fall * dt;
        let x = pos[k]! + Math.sin(t * 0.9 + seed[i]!) * 0.25 * dt + wind * dt; // 살짝 흔들리며 바람 쪽(+x)으로
        const z = pos[k + 2]! + Math.cos(t * 0.7 + seed[i]! * 1.3) * 0.12 * dt;
        // 상자를 벗어나면 반대쪽으로 되감는다(사진기를 따라간다)
        x = ox + wrap(x - ox, rx);
        y = oy + wrap(y - oy, ry);
        pos[k] = x;
        pos[k + 1] = y;
        pos[k + 2] = oz + wrap(z - oz, rx);
      }
      geo.attributes.position!.needsUpdate = true;
    },
  };
}
