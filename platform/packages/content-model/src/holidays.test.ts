import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_HOLIDAYS, holidaySettings, snowWindow, type HolidaySettings } from './holidays.ts';

/** Момент по времени ЕКБ (UTC+5): «2026-12-03 10:00». */
const ekb = (s: string) => Date.parse(`${s.replace(' ', 'T')}:00+05:00`);
const on = (from = { day: 1, month: 12 }, to = { day: 14, month: 1 }): Pick<HolidaySettings, 'snow'> => ({ snow: { enabled: true, from, to } });

test('снег выключен — окна нет', () => {
  assert.equal(snowWindow(DEFAULT_HOLIDAYS, ekb('2026-12-03 10:00')), null);
  assert.equal(snowWindow(null, ekb('2026-12-03 10:00')), null);
});

test('период через Новый год: 1 декабря 00:00 — 14 января 23:59 по ЕКБ', () => {
  const w = snowWindow(on(), ekb('2026-12-03 10:00'));
  assert.deepEqual(w, { start: ekb('2026-12-01 00:00'), end: ekb('2027-01-15 00:00') });
});

test('в январе — окно, начавшееся в декабре прошлого года', () => {
  const w = snowWindow(on(), ekb('2027-01-10 12:00'));
  assert.deepEqual(w, { start: ekb('2026-12-01 00:00'), end: ekb('2027-01-15 00:00') });
});

test('после окна — ближайшее следующее (страница несёт его, снег включит браузер)', () => {
  const w = snowWindow(on(), ekb('2027-01-15 00:00'));
  assert.deepEqual(w, { start: ekb('2027-12-01 00:00'), end: ekb('2028-01-15 00:00') });
  const summer = snowWindow(on(), ekb('2027-07-01 09:00'));
  assert.equal(summer?.start, ekb('2027-12-01 00:00'));
});

test('период внутри года и последний день месяца', () => {
  const w = snowWindow(on({ day: 20, month: 12 }, { day: 31, month: 12 }), ekb('2026-12-03 10:00'));
  assert.deepEqual(w, { start: ekb('2026-12-20 00:00'), end: ekb('2027-01-01 00:00') });
  // 31 февраля нет — до конца февраля
  const feb = snowWindow(on({ day: 1, month: 2 }, { day: 31, month: 2 }), ekb('2027-02-10 10:00'));
  assert.equal(feb?.end, ekb('2027-03-01 00:00'));
});

test('старые настройки без снега читаются: снег выключен, период по умолчанию', () => {
  const { snow: _snow, ...old } = DEFAULT_HOLIDAYS;
  const parsed = holidaySettings.parse(old);
  assert.deepEqual(parsed.snow, { enabled: false, from: { day: 1, month: 12 }, to: { day: 14, month: 1 } });
});
