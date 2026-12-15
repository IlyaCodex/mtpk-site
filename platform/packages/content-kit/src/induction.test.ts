import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkModel, depth, init, machines, roles, solve, tasks, trial, type HeatingInput } from './induction.ts';

function calculate(task: string, fields: Partial<HeatingInput> = {}) {
  const r = solve({ ...init(task), ...fields } as HeatingInput);
  assert.ok(!('error' in r), JSON.stringify(r));
  return r;
}
const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} ≠ ${expected}`);

test('ковка Ø50 × 260 мм: баланс мощности, таймер и выпуск на двух моделях', () => {
  const r = calculate('forge');
  close(r.dh, 683.37);
  close(r.q, 2733.48);
  close(r.pMetal, 34.1685);
  close(r.lo, 56.9475);
  close(r.hi, 75.93);
  assert.equal(r.plan, 288);
  const [best, min] = r.choices;
  assert.equal(best!.key, 'ui-80avn');
  assert.deepEqual(best!.perShift, [300, 374]);
  assert.equal(min!.key, 'ui-60avn');
  assert.deepEqual(min!.feasible, [232, 300]);
  assert.equal(min!.long, true);
});

test('закалка вала Ø55: запятая и точка, слой для расчёта мощности и ручная частота', () => {
  const hard = calculate('hard', { layer: '1,8' });
  assert.equal(hard.choices[0]!.point.f, 35);
  assert.equal(calculate('hard', { layer: '1.0' }).choices[0]!.point.f, 113);
  const warm = calculate('hard', { warm: '2,5' });
  assert.ok(warm.q > hard.q);
  assert.equal(warm.choices[0]!.point.f, 35);
  const manual = calculate('hard', { freq: '51' });
  assert.equal(manual.choices[0]!.point.kind, 'manual');
  assert.equal(manual.choices[0]!.point.f, 51);
  assert.ok('error' in solve({ ...init('hard'), warm: '1,5' }));
});

test('сквозной нагрев: три предложения по возрастанию мощности', () => {
  assert.deepEqual(
    roles(calculate('through')).map(({ m }) => m.key),
    ['ui-80avn', 'ui-100avn', 'ui-120avn'],
  );
});

test('все семь операций: проверка подбора по установке, сети и диапазону частот', () => {
  assert.equal(machines.length, 25);
  for (const task of Object.keys(tasks)) {
    const r = calculate(task);
    assert.ok(r.choices.length, task);
    for (const m of machines) {
      const match = r.choices.find((v) => v.key === m.key);
      const reverse = checkModel(r, m);
      assert.equal(!reverse.flaws.length, !!match, task + ' ' + m.key);
      if (match) assert.deepEqual(match.point, reverse.point);
    }
  }
});

test('расход по счётчику, пробный нагрев и обратный расчёт частоты', () => {
  const r = calculate('forge', { method: 'meter', meter: '1,5', tariff: '7.50' });
  assert.deepEqual(r.cost, [11.25, 11.25]);
  const t = trial(r, '80', '68,337');
  assert.ok('transfer' in t);
  close(t.transfer, 50);
  const d = depth({ state: 'hot', freq: 20, delta: 0, mu: 1, rho: 1, inverse: false });
  assert.ok(!('error' in d));
  close(d.delta, 3.5588127);
  const inverse = depth({ ...d, inverse: true });
  assert.ok(!('error' in inverse));
  close(inverse.freq, 20);
  assert.ok('error' in solve({ ...init('forge'), time: '0' }));
  assert.ok('error' in solve({ ...init('forge'), mat: 'constructor' }));
});
