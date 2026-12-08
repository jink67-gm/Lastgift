// 웹판 단위 시험(tests/unit)이 부르는 src/core 함수의 입력·결과를 모두 적는다 → Godot가 같은 입력으로 다시 불러 비교한다.
// 시험을 손으로 옮기지 않아도 웹판 시험의 모든 장면(담 넘기·자물쇠·각 장 완료 등)이 Godot 대조에 들어간다.
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { afterAll, expect, vi } from 'vitest';

const OUT = join(__dirname, '../../godot/tests/fixtures/calls');
const LIMIT = 300; // 한 시험 파일에서 함수 하나당 최대 기록 수
const rec: Record<string, { fn: string; args: unknown; out: unknown }[]> = {};
const counts: Record<string, number> = {};

function finite(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (typeof v === 'function' || typeof v === 'symbol' || typeof v === 'bigint') return false;
  if (v instanceof Set || v instanceof Map) return false;
  if (Array.isArray(v)) return v.every(finite);
  if (v && typeof v === 'object') return Object.values(v).every((x) => x === undefined || finite(x));
  return true;
}
const clone = (v: unknown) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));

function wrap(mod: string, m: Record<string, unknown>) {
  const out: Record<string, unknown> = { ...m };
  for (const [k, f] of Object.entries(m)) {
    if (typeof f !== 'function' || /^[A-Z]/.test(k)) continue;
    out[k] = (...args: unknown[]) => {
      const okIn = finite(args);
      const a = okIn ? clone(args) : null;
      const res = (f as (...x: unknown[]) => unknown)(...args);
      const key = `${mod}.${k}`;
      if (okIn && finite(res) && (counts[key] = (counts[key] ?? 0) + 1) <= LIMIT) (rec[mod] ??= []).push({ fn: k, args: a, out: clone(res) });
      return res;
    };
  }
  return out;
}

for (const mod of ['collision', 'screenSpace', 'player', 'framing', 'carry', 'sewing', 'sorting', 'chapter1', 'chapter3', 'chapter4', 'finale', 'run', 'prologue', 'presence', 'quality', 'playLog', 'titleMenu', 'treePhoto', 'adoption', 'finaleScenes']) {
  vi.doMock(`../../src/core/${mod}`, async (orig) => wrap(mod, (await orig()) as Record<string, unknown>));
  vi.doMock(`/src/core/${mod}`, async (orig) => wrap(mod, (await orig()) as Record<string, unknown>));
}

afterAll(() => {
  const file = basename(expect.getState().testPath ?? 'unknown', '.test.ts');
  mkdirSync(OUT, { recursive: true });
  for (const [mod, list] of Object.entries(rec)) writeFileSync(join(OUT, `${file}__${mod}.json`), JSON.stringify(list) + '\n');
});
