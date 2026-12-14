import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/Button";

describe("Button", () => {
  it("renderiza um botão com o texto", () => {
    render(<Button variant="primary">Simular economia</Button>);
    expect(screen.getByRole("button", { name: "Simular economia" })).toBeInTheDocument();
  });

  it("com href renderiza um link", () => {
    render(<Button variant="ghost" href="#simulador">Simular economia</Button>);
    expect(screen.getByRole("link", { name: "Simular economia" })).toHaveAttribute("href", "#simulador");
  });
});
