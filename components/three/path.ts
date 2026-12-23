type Point = readonly [number, number, number];

/**
 * Trajeto em linha quebrada com os comprimentos já calculados: achar um ponto custa só uma
 * interpolação, sem criar objetos a cada quadro.
 */
export function createPolyline(points: readonly Point[]) {
  if (points.length < 2) throw new RangeError("O trajeto precisa de pelo menos dois pontos.");
  const ends: number[] = [];
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    length += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    ends.push(length);
  }

  /** Escreve em `out` o ponto a uma fração `u` (0..1) do comprimento total. */
  function at(u: number, out: { x: number; y: number; z: number }) {
    const d = Math.min(1, Math.max(0, u)) * length;
    let i = 0;
    while (i < ends.length - 1 && ends[i] < d) i++;
    const from = i === 0 ? 0 : ends[i - 1];
    const span = ends[i] - from;
    const k = span > 0 ? (d - from) / span : 0;
    const [a, b] = [points[i], points[i + 1]];
    out.x = a[0] + (b[0] - a[0]) * k;
    out.y = a[1] + (b[1] - a[1]) * k;
    out.z = a[2] + (b[2] - a[2]) * k;
  }

  return { points, length, at };
}

export type Polyline = ReturnType<typeof createPolyline>;
