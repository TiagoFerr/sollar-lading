import { SIMULATOR_CONFIG, type Profile } from "./config";

export type SimulationResult = {
  monthlyKwh: number;
  systemKwp: number;
  panels: number;
  investment: number;
  monthlySavings: number;
  yearlySavings: number;
  paybackYears: number;
};

const BRAZILIAN = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/;
const DOT_DECIMAL = /^\d+\.\d{1,2}$/;

/** Lê um valor em reais ("R$ 1.250,50" → 1250.5). Devolve null se não for um valor válido. */
export function parseBRL(input: string): number | null {
  const text = input.trim().replace(/^R\$\s*/i, "");
  if (DOT_DECIMAL.test(text)) return Number(text);
  const match = BRAZILIAN.exec(text);
  if (!match) return null;
  return Number(`${match[1].replaceAll(".", "")}.${match[2] ?? "0"}`);
}

function round(value: number, digits: number) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** Estima o sistema solar e a economia para uma conta mensal em reais. */
export function simulate(monthlyBill: number, profile: Profile): SimulationResult {
  if (!Number.isFinite(monthlyBill) || monthlyBill <= 0) {
    throw new RangeError("A conta mensal precisa ser maior que zero.");
  }
  const { tariffPerKwh, sunHoursPerDay, daysPerMonth, performanceRatio, panelWp, pricePerWp } = SIMULATOR_CONFIG;
  const offset = SIMULATOR_CONFIG.maxOffsetRatio[profile];

  const monthlyKwh = monthlyBill / tariffPerKwh;
  const systemKwp = (monthlyKwh * offset) / (sunHoursPerDay * daysPerMonth * performanceRatio);
  const panels = Math.ceil((systemKwp * 1000) / panelWp);
  const investment = panels * panelWp * pricePerWp;
  const monthlySavings = monthlyBill * offset;
  const yearlySavings = monthlySavings * 12;

  return {
    monthlyKwh,
    systemKwp: round(systemKwp, 2),
    panels,
    investment: round(investment, 2),
    monthlySavings: round(monthlySavings, 2),
    yearlySavings: round(yearlySavings, 2),
    paybackYears: round(investment / yearlySavings, 1),
  };
}
