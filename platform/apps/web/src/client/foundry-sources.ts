/** Полные H.264 остаются базовыми. Проверяем альтернативу без сетевых запросов.
 * Кодек для первого показа выбирается один раз, до загрузки mp4. */
type Track = [file: string | undefined, width: number, height: number, bitrate: number];

export function videoSources(video: HTMLVideoElement, enabled: boolean, tracks: Track[]) {
  const selected = new Set<string>();
  let disabled = false;
  const normal = (src: string) => src.replace('/av1/', '/');
  const select = (src?: string) => {
    if (!src || disabled || !selected.has(src)) return src;
    return src.slice(0, src.lastIndexOf('/') + 1) + 'av1/' + src.slice(src.lastIndexOf('/') + 1);
  };
  const fallback = (src: string) => {
    if (disabled || !src.includes('/av1/')) return false;
    disabled = true;
    return true;
  };
  const probe = async ([src, width, height, bitrate]: Track) => {
    if (!src || !src.endsWith('.mp4')) return;
    const level = width > 1920 ? '12' : '08';
    const contentType = 'video/mp4; codecs="av01.0.' + level + 'M.08"';
    try {
      if (!video.canPlayType(contentType)) return;
      const caps = await navigator.mediaCapabilities.decodingInfo({
        type: 'file', video: { contentType, width, height, framerate: 24, bitrate },
      });
      if (caps.supported && caps.smooth && caps.powerEfficient) return src;
    } catch { /* Нет данных о декодере. Оставляем исходную версию. */ }
  };
  const ready = enabled && typeof navigator.mediaCapabilities?.decodingInfo === 'function'
    ? new Promise<void>((done) => {
        // При долгом ответе системы не тормозим появление панорамы и не
        // меняем вариант, когда браузер уже начал скачивать первый файл.
        let closed = false;
        const timer = window.setTimeout(() => { closed = true; done(); }, 140);
        void Promise.all(tracks.map(probe)).then((results) => {
          if (closed) return;
          clearTimeout(timer);
          for (const file of results) if (file) selected.add(file);
          done();
        });
      })
    : undefined;
  return { select, normal, fallback, ready };
}
