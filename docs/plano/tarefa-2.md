# Tarefa 2 — Cálculo do simulador

Leia antes: `00-plano.md`. Depende da Tarefa 1.

**Arquivos:** `lib/simulator/config.ts`, `lib/simulator/simulate.ts`, `tests/lib/simulator/simulate.test.ts`.

**Produz:**
```ts
export type Profile = 'casa' | 'negocio' | 'campo';
export const SIMULATOR_CONFIG: { tariffPerKwh: 0.95; sunHoursPerDay: 4.5; daysPerMonth: 30; pricePerWp: 4.2; panelWp: 550; performanceRatio: 0.8; maxOffsetRatio: Record<Profile, number> };
// maxOffsetRatio: casa 0.95, negocio 0.9, campo 0.92 (parte da conta que dá para compensar)
export function parseBRL(input: string): number | null;   // "R$ 1.250,50" -> 1250.5; inválido -> null
export type SimulationResult = { monthlyKwh: number; systemKwp: number; panels: number; investment: number; monthlySavings: number; yearlySavings: number; paybackYears: number };
export function simulate(monthlyBill: number, profile: Profile): SimulationResult; // lança RangeError se monthlyBill <= 0 ou não finito
```
Fórmulas: `monthlyKwh = bill / tariff`; `systemKwp = monthlyKwh*maxOffset / (sunHours*days*performanceRatio)`; `panels = ceil(systemKwp*1000 / panelWp)`; `investment = panels*panelWp*pricePerWp`; `monthlySavings = bill*maxOffset`; `paybackYears = investment / (monthlySavings*12)`. Arredondar dinheiro para 2 casas, kWp para 2 casas e payback para 1 casa.

- [ ] Passo 1: testes:
  - `parseBRL('R$ 1.250,50') === 1250.5`; `parseBRL('500') === 500`; `parseBRL('abc') === null`; `parseBRL('') === null`.
  - `simulate(500, 'casa')`: `monthlyKwh ≈ 526.32`, `systemKwp === 4.63`, `panels === 9`, `investment === 20790`, `monthlySavings === 475`, `paybackYears === 3.6`.
  - `simulate(0, 'casa')` e `simulate(-10, 'campo')` lançam `RangeError`.
  - Trocar só o perfil muda `monthlySavings` (casa ≠ negocio para a mesma conta).
- [ ] Passo 2: `pnpm test` → falha.
- [ ] Passo 3: implementar `config.ts` e `simulate.ts`.
- [ ] Passo 4: `pnpm test --coverage` → passa, com `lib/` ≥ 80%.
- [ ] Passo 5: commit `feat: cálculo do simulador de economia`.
