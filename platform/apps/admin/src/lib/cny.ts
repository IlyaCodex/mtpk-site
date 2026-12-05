'use client';

import { useEffect, useState } from 'react';
import { cnyToRub, rateText } from '@mtpk/content-model';
import { api } from './client-api';

/**
 * Курс юаня для полей цены (карточка товара, позиция склада): цена в юанях → рубли по действующему курсу, до тысяч.
 * Окончательно рубли считает контент-сервис при сохранении и пересчитывает при смене курса (раздел «Курс юаня»).
 */
export type CnyRate = {
  /** действующий курс (свой или ЦБ), ₽ за 1 юань; null — курса нет */
  rate: number | null;
  manual: number | null;
  cbr: { rate: number; date: string; fetchedAt: string } | null;
  step: number;
};

let pending: Promise<CnyRate | null> | null = null;

/** Курс — один запрос на страницу админки. undefined — ещё грузится, null — сервис не ответил. */
export function useCnyRate(): CnyRate | null | undefined {
  const [state, setState] = useState<CnyRate | null | undefined>(undefined);
  useEffect(() => {
    pending ??= api<CnyRate>('content/cny-rate').catch(() => {
      pending = null;
      return null;
    });
    let alive = true;
    void pending.then((r) => {
      if (alive) setState(r);
    });
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

/** ГГГГ-ММ-ДД → ДД.ММ.ГГГГ */
export const dateRu = (iso: string) => iso.split('-').reverse().join('.');

/** Откуда курс: «курс ЦБ на 05.12.2026 — 12,4365 ₽» или «свой курс — 12,50 ₽». */
export function rateSource(r: Pick<CnyRate, 'rate' | 'manual' | 'cbr'>): string {
  if (r.manual !== null) return `свой курс — ${rateText(r.manual)}`;
  if (r.cbr) return `курс ЦБ на ${dateRu(r.cbr.date)} — ${rateText(r.cbr.rate)}`;
  return 'курса нет';
}

/** Рубли по курсу, если он есть. */
export const rubOf = (cny: number, rate: number | null | undefined): number | undefined => (rate ? cnyToRub(cny, rate) : undefined);

/** Цифры из ввода («141 900 ¥», «141900,50») — целые юани; пусто или 0 — нет цены. */
export function cnyInput(text: string): number | undefined {
  const n = Number(text.split(/[.,]/)[0]!.replace(/\D/g, ''));
  return n > 0 ? n : undefined;
}
