import assert from 'node:assert/strict';
import test from 'node:test';
import { transformerRequest } from './transformers.ts';
import { transformerRedirect } from '../lib/transformer-redirects.ts';

test('Опросный лист передаёт DWG и комплект с количеством вложений', () => {
  const dwg = new File(['drawing'], 'чертёж.DWG');
  const pdf = new File(['test'], 'ТЗ.pdf');
  for (const batch of [[dwg], [pdf, dwg], Array(5).fill(pdf)]) {
    const payload = transformerRequest(new FormData(), 'Проект', 'id', batch);
    assert.equal(payload.get('attachment_count'), String(batch.length));
    assert.equal(payload.getAll('files[]').length, batch.length);
    assert.equal(payload.has('file'), false);
  }
});

test('Старые адреса заявок на КТП ведут к общей форме и сохраняют параметры', () => {
  for (const slug of ['podbor', 'dokumenty', 'servis-i-zapchasti']) {
    assert.equal(transformerRedirect('/products/transformatory/' + slug + '/', '?power=630'), '/products/transformatory/ktp/?power=630#leadgen');
  }
  assert.equal(transformerRedirect('/products/transformatory/ktp/', ''), undefined);
});

test('Трансформаторы: контакты, согласие, готовая конфигурация и вложение попадают в одну заявку', () => {
  const values = { phone: '+70000000000', name: 'Тест', email: 'test@example.org', form_ts: '1000', consent: 'v2026.1', source: 'Трансформаторы', hp_token: '' };
  const fields = new FormData();
  for (const [k, v] of Object.entries(values)) fields.set(k, v);
  fields.set('task', 'Ввод пользователя');
  fields.set('project_item', 'ktp');
  const file = new File(['test'], 'схема.pdf', { type: 'application/pdf' });
  const result = transformerRequest(fields, 'КТП 630 кВА, ввод пользователя', 'abc', file);
  for (const [k, v] of Object.entries(values)) assert.equal(result.get(k), v);
  assert.equal(result.get('request_id'), 'abc');
  assert.equal(result.get('task'), 'КТП 630 кВА, ввод пользователя');
  assert.equal(result.has('project_item'), false);
  assert.equal((result.get('file') as File).name, file.name);
  assert.equal(transformerRequest(fields, 'Перезвоните', 'def').has('file'), false);
});
