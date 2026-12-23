import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createLabels, labelSide, type Label } from "@/components/three/labels";
import { createPolyline } from "@/components/three/path";
import { createFrameWatch } from "@/components/three/quality";

describe("createPolyline", () => {
  const path = createPolyline([[0, 0, 0], [3, 0, 0], [3, 1, 0]]);
  const at = (u: number) => {
    const p = { x: 0, y: 0, z: 0 };
    path.at(u, p);
    return [p.x, p.y, p.z];
  };

  it("anda em velocidade constante, mesmo com trechos de tamanhos diferentes", () => {
    expect(path.length).toBe(4);
    expect(at(0)).toEqual([0, 0, 0]);
    expect(at(0.5)).toEqual([2, 0, 0]);
    expect(at(0.75)).toEqual([3, 0, 0]);
    expect(at(1)).toEqual([3, 1, 0]);
  });

  it("limita frações fora de 0..1 e recusa trajeto sem trecho", () => {
    expect(at(-1)).toEqual([0, 0, 0]);
    expect(at(2)).toEqual([3, 1, 0]);
    expect(() => createPolyline([[0, 0, 0]])).toThrow(RangeError);
  });
});

describe("createFrameWatch", () => {
  const feed = (watch: (ms: number) => boolean, ms: number, n: number) => Array.from({ length: n }, () => watch(ms)).filter(Boolean).length;

  it("avisa uma única vez quando o aparelho não acompanha", () => {
    expect(feed(createFrameWatch(), 70, 400)).toBe(1);
  });

  it("não reage ao ritmo normal, ao aquecimento nem a pausas", () => {
    expect(feed(createFrameWatch(), 33, 400)).toBe(0);
    expect(feed(createFrameWatch(), 70, 30)).toBe(0);
    expect(feed(createFrameWatch(), 5000, 400)).toBe(0);
  });
});

describe("etiquetas", () => {
  it("passam para a esquerda do ponto quando seriam cortadas", () => {
    expect(labelSide(100, 120, 1440)).toBe("right");
    expect(labelSide(1390, 120, 1440)).toBe("left");
    expect(labelSide(50, 120, 100)).toBe("right"); // sem espaço em nenhum lado
  });

  it("invertem o desenho perto da borda direita e não mexem no DOM se nada mudou", () => {
    const host = document.createElement("div");
    const camera = new PerspectiveCamera(38, 2, 1, 100);
    camera.position.set(0, 0, 10);
    camera.updateMatrixWorld();
    const labels = createLabels(host, [{ text: "Rede elétrica", pos: new Vector3(6, 0, 0), start: 0, k: 1, dy: 5 }]);
    const el = host.firstElementChild as HTMLElement;
    Object.defineProperty(el, "offsetWidth", { value: 130 });
    labels.update(camera, { width: 800, height: 400 });
    expect(el.style.flexDirection).toBe("row-reverse");
    expect(el.style.transform).toContain("-100%");
    el.style.transform = "none";
    labels.update(camera, { width: 800, height: 400 });
    expect(el.style.transform).toBe("none");
  });

  it("ficam ocultas até aparecer e somem do DOM no descarte", () => {
    const host = document.createElement("div");
    const label: Label = { text: "Inversor", pos: new Vector3(0, 0, 0), start: 0, k: 0 };
    const camera = new PerspectiveCamera(38, 2, 1, 100);
    camera.position.set(0, 0, 10);
    camera.updateMatrixWorld();
    const labels = createLabels(host, [label]);
    const el = host.firstElementChild as HTMLElement;
    labels.update(camera, { width: 800, height: 400 });
    expect(Number(el.style.opacity)).toBe(0);
    label.k = 1;
    labels.update(camera, { width: 800, height: 400 });
    expect(el).toHaveTextContent("Inversor");
    expect(Number(el.style.opacity)).toBe(1);
    expect(el.style.transform).toMatch(/^translate\(400(\.0)?px, 200(\.0)?px\)/);
    labels.dispose();
    expect(host).toBeEmptyDOMElement();
  });
});
