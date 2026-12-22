import assert from 'node:assert/strict';
import test from 'node:test';
import { unzipSync } from 'fflate';
import { checkStored, projectFiles } from './project-files.ts';
import { ATTACH_MAX_BYTES } from './attachment.ts';
import { parseLead } from './fields.ts';

const dwg = { field: 'files[]', filename: 'щит.dwg', data: Buffer.from('AC1032'.padEnd(128, '\0')), truncated: false };
const pdf = { ...dwg, filename: 'ТЗ.pdf', data: Buffer.from('%PDF-1.7') };

test('Вложения КТП: одиночные файлы и комплект, имена не перезаписываются', () => {
  assert.equal(projectFiles([], '0').file, null);
  assert.equal(projectFiles([{ ...pdf, field: 'file' }], '1').file?.name, pdf.filename);
  assert.equal(projectFiles([dwg], '1').file?.name, dwg.filename);
  const files = [pdf, dwg, pdf, dwg, pdf];
  const bundle = projectFiles(files, '5').file!;
  assert.ok(checkStored(bundle.name, bundle.data).ok);
  const output = Object.values(unzipSync(bundle.data));
  assert.deepEqual(output.map(b => Buffer.from(b)), files.map(f => f.data));
  assert.ok(projectFiles([{ ...dwg, data: bundle.data, filename: bundle.name }], '1').error);
  bundle.data[5] ^= 1;
  assert.ok(!checkStored(bundle.name, bundle.data).ok);
  assert.equal(parseLead({ task: 'Я'.repeat(16000) }).task.length, 16000);
});

test('Отказ целиком при подмене, потере, смешении и превышении лимитов', () => {
  for (const file of [{ ...pdf, field: 'file' }, { ...pdf, filename: 'fake.dwg' }, { ...dwg, truncated: true },
    { ...pdf, data: Buffer.alloc(0) }, { ...dwg, data: Buffer.alloc(ATTACH_MAX_BYTES) }]) {
    assert.ok(projectFiles([pdf, file], '2').error);
  }
  assert.ok(projectFiles([pdf, dwg], '3').error);
  assert.ok(projectFiles([dwg]).error);
  assert.ok(projectFiles(Array(6).fill(pdf), '6').error);
});
