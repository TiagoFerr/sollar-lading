import { describe, expect, it } from "vitest";
import { SIMULATOR_CONFIG } from "@/lib/simulator/config";
import { parseBRL, simulate } from "@/lib/simulator/simulate";

describe("parseBRL", () => {
  it.each([
    ["R$ 1.250,50", 1250.5],
    ["R$\u00a01.250,50", 1250.5], // espaço que o Intl usa ao formatar moeda
    ["500", 500],
    ["  1250,5 ", 1250.5],
    ["1.250", 1250],
    ["1.250.000,00", 1250000],
    ["1250.50", 1250.5], // teclado numérico com ponto decimal
    ["0", 0],
  ])("lê %j como %d", (input, expected) => {
    expect(parseBRL(input)).toBe(expected);
  });

  it.each(["", "   ", "abc", "R$", "-10", "12a", "1,250.50", "1.25.0", "10,505", "1 250"])("recusa %j", (input) => {
    expect(parseBRL(input)).toBeNull();
  });
});

describe("simulate", () => {
  it("dimensiona o sistema de uma casa com conta de R$ 500", () => {
    const r = simulate(500, "casa");
    expect(r.monthlyKwh).toBeCloseTo(526.32, 2);
    expect(r).toMatchObject({
      systemKwp: 4.63,
      panels: 9,
      investment: 20790,
      monthlySavings: 475,
      yearlySavings: 5700,
      paybackYears: 3.6,
    });
  });

  it.each([0, -10, NaN, Infinity])("lança RangeError para a conta %d", (bill) => {
    expect(() => simulate(bill, "campo")).toThrow(RangeError);
  });

  it("muda a economia quando só o perfil muda", () => {
    expect(simulate(500, "casa").monthlySavings).toBe(475);
    expect(simulate(500, "negocio").monthlySavings).toBe(450);
    expect(simulate(500, "campo").monthlySavings).toBe(460);
  });

  it("arredonda dinheiro para centavos", () => {
    const r = simulate(333.33, "casa");
    expect(r.monthlySavings).toBe(316.66);
    expect(r.yearlySavings).toBe(3799.96); // a partir do valor exato, não do mensal já arredondado
  });

  it("indica pelo menos um painel, com investimento de painéis inteiros", () => {
    const r = simulate(1, "casa");
    expect(r.panels).toBe(1);
    expect(r.investment).toBe(SIMULATOR_CONFIG.panelWp * SIMULATOR_CONFIG.pricePerWp);
  });
});
