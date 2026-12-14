import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PROFILE_CONTENT } from "@/features/profile/content";
import { ProfileProvider, useProfile } from "@/features/profile/ProfileProvider";
import { ProfileSwitch } from "@/features/profile/ProfileSwitch";

function Consumer() {
  const { profile, content } = useProfile();
  return (
    <p data-testid="out">
      {profile}|{content.headline}
    </p>
  );
}

describe("PROFILE_CONTENT", () => {
  it("tem os 3 perfis, cada um com 3 números, 3 soluções e 2 casos", () => {
    expect(Object.keys(PROFILE_CONTENT).sort()).toEqual(["campo", "casa", "negocio"]);
    for (const c of Object.values(PROFILE_CONTENT)) {
      expect(c.stats).toHaveLength(3);
      expect(c.solutions).toHaveLength(3);
      expect(c.cases).toHaveLength(2);
    }
  });

  it("usa os rótulos definidos no plano", () => {
    expect(PROFILE_CONTENT.casa.label).toBe("Para sua casa");
    expect(PROFILE_CONTENT.negocio.label).toBe("Para seu negócio e usina");
    expect(PROFILE_CONTENT.campo.label).toBe("Para o campo");
  });
});

describe("ProfileSwitch", () => {
  it("começa em casa e muda para campo ao clicar", () => {
    render(
      <ProfileProvider>
        <ProfileSwitch />
        <Consumer />
      </ProfileProvider>,
    );
    expect(screen.getByRole("radiogroup")).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(screen.getByTestId("out")).toHaveTextContent(`casa|${PROFILE_CONTENT.casa.headline}`);

    fireEvent.click(screen.getByRole("radio", { name: "Para o campo" }));
    expect(screen.getByRole("radio", { name: "Para o campo" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTestId("out")).toHaveTextContent(`campo|${PROFILE_CONTENT.campo.headline}`);
  });

  it("navega com as setas do teclado", () => {
    render(
      <ProfileProvider>
        <ProfileSwitch />
        <Consumer />
      </ProfileProvider>,
    );
    const casa = screen.getByRole("radio", { name: "Para sua casa" });
    fireEvent.keyDown(casa, { key: "ArrowRight" });
    expect(screen.getByRole("radio", { name: "Para seu negócio e usina" })).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Para seu negócio e usina" }), { key: "ArrowLeft" });
    expect(casa).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(casa, { key: "ArrowLeft" });
    expect(screen.getByRole("radio", { name: "Para o campo" })).toHaveAttribute("aria-checked", "true");
  });
});

describe("useProfile", () => {
  it("lança erro fora do provider", () => {
    const spy = console.error;
    console.error = () => {};
    expect(() => render(<Consumer />)).toThrow("useProfile precisa de ProfileProvider");
    console.error = spy;
  });
});
