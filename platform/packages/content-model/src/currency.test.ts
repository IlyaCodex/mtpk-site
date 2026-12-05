import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cnyRate, cnyRateSettings, cnyToRub, parseCbrCny, rateText } from './currency.ts';

test('рубли из юаней — по курсу, до тысяч', () => {
  // пример Евгения: 1 593 367,22 → 1 593 000
  assert.equal(cnyToRub(141_900, 11.2288), 1_593_000);
  assert.equal(cnyToRub(100_000, 11.9951), 1_200_000); // 1 199 510 — вверх
  assert.equal(cnyToRub(100_000, 11.9949), 1_199_000); // 1 199 490 — вниз
  assert.equal(cnyToRub(10, 11.5), 1_000); // не меньше 1 000 ₽
});

test('действующий курс: свой главнее курса ЦБ', () => {
  const cbr = { rate: 11.2345, date: '2026-12-05', fetchedAt: '2026-12-05T06:00:00.000Z' };
  assert.equal(cnyRate({ cbr, manual: null }), 11.2345);
  assert.equal(cnyRate({ cbr, manual: 12 }), 12);
  assert.equal(cnyRate({ cbr: null, manual: null }), null);
  assert.deepEqual(cnyRateSettings.parse({}), { cbr: null, manual: null });
});

test('курс ЦБ из ежедневного файла: юань, номинал, дата', () => {
  const xml = `<?xml version="1.0" encoding="windows-1251"?><ValCurs Date="05.12.2026" name="Foreign Currency Market">
    <Valute ID="R01235"><NumCode>840</NumCode><CharCode>USD</CharCode><Nominal>1</Nominal><Name>Доллар США</Name><Value>80,1234</Value><VunitRate>80,1234</VunitRate></Valute>
    <Valute ID="R01375"><NumCode>156</NumCode><CharCode>CNY</CharCode><Nominal>10</Nominal><Name>Китайский юань</Name><Value>112,3456</Value><VunitRate>11,23456</VunitRate></Valute>
  </ValCurs>`;
  assert.deepEqual(parseCbrCny(xml), { rate: 11.2346, date: '2026-12-05' });
  assert.equal(parseCbrCny('<ValCurs Date="05.12.2026"></ValCurs>'), null);
  assert.equal(parseCbrCny('нет ответа'), null);
});

test('курс в подписях', () => {
  assert.equal(rateText(11.2346).replace(/\s/g, ' '), '11,2346 ₽');
  assert.equal(rateText(12).replace(/\s/g, ' '), '12,00 ₽');
});
