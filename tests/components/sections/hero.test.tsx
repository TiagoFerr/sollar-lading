import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hero } from "@/components/sections/Hero";
import { ProfileProvider } from "@/features/profile/ProfileProvider";
import { PROFILE_CONTENT } from "@/features/profile/content";

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
});

function setup(initial?: "casa" | "negocio" | "campo") {
  return render(
    <ProfileProvider initial={initial}>
      <Hero />
    </ProfileProvider>,
  );
}

describe("Hero", () => {
  it("é enxuto: título, uma frase e uma única ação", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(PROFILE_CONTENT.casa.headline);
    expect(screen.getByText(PROFILE_CONTENT.casa.subhead)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Simular minha economia" })).toHaveAttribute("href", "#simulador");
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByRole("link", { name: "Falar no WhatsApp" })).toBeNull();
  });

  it("usa o título do perfil recebido", () => {
    setup("campo");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(PROFILE_CONTENT.campo.headline);
  });

  it("usa #hero-3d como fundo (aria-hidden) sem carregar o canvas", () => {
    const { container } = setup();
    const slot = container.querySelector("#hero-3d");
    expect(slot).toBeInTheDocument();
    expect(slot?.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("convida a rolar a página", () => {
    setup();
    expect(screen.getByRole("link", { name: /Role para ver como funciona/ })).toHaveAttribute("href", "#solucoes");
  });
});
