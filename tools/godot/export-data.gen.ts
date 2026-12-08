// 웹판 src/data/*·src/core/*의 내보낸 값(함수 제외)을 godot/data/*.json으로 그대로 옮긴다.
// Godot 쪽은 이 JSON만 읽는다 → 수치·배치가 웹판과 늘 같다(손으로 옮겨 적지 않는다).
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { it } from 'vitest';

const OUT = join(__dirname, '../../godot/data');

/** JSON으로 옮길 수 있는 값만 남긴다(함수·undefined는 뺀다). 숫자는 그대로(NaN·무한대는 없어야 한다) */
function plain(v: unknown, path: string): unknown {
  if (typeof v === 'function' || v === undefined) return undefined;
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error(`${path}: 유한하지 않은 수 ${v}`);
    return v;
  }
  if (v === null || typeof v !== 'object') return v;
  if (v instanceof Set) return [...v].map((x, i) => plain(x, `${path}[${i}]`));
  if (v instanceof Map) return Object.fromEntries([...v].map(([k, x]) => [String(k), plain(x, `${path}.${k}`)]));
  if (Array.isArray(v)) return v.map((x, i) => plain(x, `${path}[${i}]`) ?? null);
  const o: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v)) {
    const p = plain(x, `${path}.${k}`);
    if (p !== undefined) o[k] = p;
  }
  return o;
}

const modules = {
  ...import.meta.glob('../../src/data/*.ts', { eager: true }),
  ...import.meta.glob('../../src/core/*.ts', { eager: true }),
} as Record<string, Record<string, unknown>>;

it('웹판 데이터 → godot/data/*.json', () => {
  mkdirSync(OUT, { recursive: true });
  for (const [file, mod] of Object.entries(modules)) {
    const dir = file.includes('/core/') ? 'core' : 'data';
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(mod)) {
      const p = plain(v, k);
      if (p !== undefined) out[k] = p;
    }
    if (Object.keys(out).length === 0) continue;
    const name = `${dir}_${basename(file, '.ts')}.json`;
    writeFileSync(join(OUT, name), JSON.stringify(out, null, 1) + '\n');
  }
});
