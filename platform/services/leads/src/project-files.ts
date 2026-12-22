import { createHash } from 'node:crypto';
import { zipSync } from 'fflate';
import { ATTACH_MAX_BYTES, checkAttachment, type AttachmentCheck } from './attachment.ts';

export interface Upload {
  field: string;
  filename: string;
  data: Buffer;
  truncated: boolean;
}

// Один приватный объект для существующей очереди, почты и поля файла CRM.
// До 5 пар локальных и центральных заголовков с именами до 210 байт.
export const STORED_MAX = ATTACH_MAX_BYTES + 4096;
const digest = (data: Buffer) => createHash('sha256').update(data).digest('hex').slice(0, 24);

export function checkStored(name: string, data: Buffer): AttachmentCheck {
  if (name === 'project-' + digest(data) + '.zip' && data.length <= STORED_MAX && data.subarray(0, 4).equals(Buffer.from('504b0304', 'hex'))) {
    return { ok: true, name };
  }
  return checkAttachment(name, data, false);
}

export function projectFiles(files: Upload[], declared?: string) {
  if (files.length > 5 || (declared !== undefined && declared !== String(files.length)) ||
      files.some(f => f.field !== 'files[]' && !(files.length === 1 && f.field === 'file')) ||
      (declared === undefined && files.some(f => f.field === 'files[]'))) {
    return { error: 'Проверьте количество вложений. Можно приложить до пяти файлов.' } as const;
  }
  if (files.reduce((sum, f) => sum + f.data.length, 0) > ATTACH_MAX_BYTES)
    return { error: 'Общий размер файлов превышает 10 МБ.' } as const;
  const entries: Record<string, Uint8Array> = Object.create(null);
  for (const [i, f] of files.entries()) {
    const checked = checkAttachment(f.filename, f.data, f.truncated);
    if (!checked.ok) return { error: checked.note } as const;
    if (/\.(docx|xlsx)$/i.test(checked.name) &&
        (!f.data.includes('[Content_Types].xml') || !f.data.includes(/docx$/i.test(checked.name) ? 'word/document.xml' : 'xl/workbook.xml'))) {
      return { error: 'Содержимое документа не соответствует расширению.' } as const;
    }
    if (files.length === 1) return { file: { name: checked.name, data: f.data } };
    entries[(i + 1) + '-' + checked.name] = f.data;
  }
  if (!files.length) return { file: null };
  const data = Buffer.from(zipSync(entries, { level: 0 }));
  if (data.length > STORED_MAX) return { error: 'Не удалось упаковать вложения.' } as const;
  return { file: { name: 'project-' + digest(data) + '.zip', data } };
}
