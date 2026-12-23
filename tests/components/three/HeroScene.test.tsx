import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HeroScene } from "@/components/three/HeroScene";

vi.mock("@/components/three/SolarSceneLazy", () => ({
  ScenePoster: () => <div data-testid="poster" />,
  SolarSceneLazy: ({ active }: { active: boolean }) => <div data-testid="cena" data-active={active} />,
}));

let show: (visible: boolean) => void;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(cb: (e: { isIntersecting: boolean }[]) => void) {
        show = (visible) => act(() => cb([{ isIntersecting: visible }]));
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("HeroScene", () => {
  it("não carrega o 3D enquanto o hero está fora da tela", () => {
    render(<HeroScene />);
    show(false);
    act(() => void vi.advanceTimersByTime(5000));
    expect(screen.getByTestId("poster")).toBeInTheDocument();
  });

  it("espera o navegador ficar ocioso e pausa a cena quando ela sai da tela", () => {
    let idle = () => {};
    vi.stubGlobal("requestIdleCallback", (cb: () => void) => ((idle = cb), 1));
    vi.stubGlobal("cancelIdleCallback", vi.fn());
    render(<HeroScene />);
    show(true);
    expect(screen.queryByTestId("cena")).toBeNull();
    act(() => idle());
    expect(screen.getByTestId("cena")).toHaveAttribute("data-active", "true");
    show(false);
    expect(screen.getByTestId("cena")).toHaveAttribute("data-active", "false");
  });

  it("usa um temporizador no Safari, que não tem requestIdleCallback, e o cancela se o hero sair antes", () => {
    vi.stubGlobal("requestIdleCallback", undefined);
    render(<HeroScene />);
    show(true);
    show(false);
    act(() => void vi.advanceTimersByTime(5000));
    expect(screen.queryByTestId("cena")).toBeNull();
    show(true);
    act(() => void vi.advanceTimersByTime(300));
    expect(screen.getByTestId("cena")).toBeInTheDocument();
  });
});
