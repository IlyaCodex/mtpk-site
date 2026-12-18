import assert from 'node:assert/strict';
import { test } from 'node:test';
import Fastify from 'fastify';
import { calculatorNames } from '@mtpk/shared/contracts';
import { calculationRoute } from './calculations.ts';

test('один счётчик на валидное событие с сайта, без произвольных данных', async (t) => {
  const app = Fastify();
  t.after(() => app.close());
  const events: string[] = [];
  calculationRoute(app, ['site.test'], async id => { events.push(id); });
  const url = '/api/calculations';
  const post = (payload: object, origin = 'https://site.test', site = 'same-origin') =>
    app.inject({ method: 'POST', url, headers: { origin, 'sec-fetch-site': site }, payload });
  const keys = Object.keys(calculatorNames);
  for (const calculator of keys) assert.equal((await post({ calculator })).statusCode, 204);
  for (const bad of [{}, { calculator: 'toString' }, { calculator: 'metal', count: 100 }, { calculator: 2 }]) {
    assert.equal((await post(bad)).statusCode, 400);
  }
  assert.equal((await post({ calculator: 'melt' }, '')).statusCode, 403);
  assert.equal((await post({ calculator: 'melt' }, 'https://elsewhere.test')).statusCode, 403);
  assert.equal((await post({ calculator: 'metal' }, undefined, 'cross-site')).statusCode, 403);
  assert.equal((await post({ calculator: 'x'.repeat(500) })).statusCode, 413);
  assert.equal((await app.inject({ method: 'GET', url })).statusCode, 404);
  assert.deepEqual(events, keys);
});
