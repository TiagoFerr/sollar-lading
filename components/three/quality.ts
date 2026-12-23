/**
 * Vigia o ritmo dos quadros e avisa UMA vez quando o aparelho não acompanha,
 * para a cena trocar nitidez por fluidez. Ignora o aquecimento e as pausas (aba oculta).
 */
export function createFrameWatch({ warmup = 30, sample = 45, limitMs = 45, pauseMs = 250 } = {}) {
  let skipped = 0;
  let count = 0;
  let sum = 0;
  let done = false;
  return function isTooSlow(frameMs: number): boolean {
    if (done || frameMs > pauseMs) return false;
    if (skipped < warmup) {
      skipped++;
      return false;
    }
    sum += frameMs;
    if (++count < sample) return false;
    done = sum / count > limitMs;
    count = sum = 0;
    return done;
  };
}
