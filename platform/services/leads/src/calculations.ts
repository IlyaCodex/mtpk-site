import type { FastifyInstance } from 'fastify';
import { calculatorNames, type CalculatorId } from '@mtpk/shared/contracts';
import { originAllowed } from './fields.ts';

/** Считаем только итоговый пересчёт. Здесь нет ни заявки, ни очереди доставки. */
export function calculationRoute(app: FastifyInstance, hosts: string[], increment: (key: CalculatorId) => Promise<void>) {
  app.post('/api/calculations', { bodyLimit: 256, schema: { hide: true } }, async (req, reply) => {
    const { origin, 'sec-fetch-site': site } = req.headers;
    if (!origin || !originAllowed(origin, undefined, hosts) || (site && site !== 'same-origin')) {
      return reply.code(403).send();
    }
    const body = req.body;
    if (!req.headers['content-type']?.startsWith('application/json') ||
        !body || typeof body !== 'object' || Object.keys(body).length !== 1 ||
        !('calculator' in body) || typeof body.calculator !== 'string' || !Object.hasOwn(calculatorNames, body.calculator)) {
      return reply.code(400).send();
    }
    await increment(body.calculator as CalculatorId);
    return reply.code(204).send();
  });
}
