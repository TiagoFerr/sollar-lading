import type { Profile } from "@/features/profile/types";

export type { Profile };

/** Premissas do simulador: valores de demonstração, reunidos aqui para serem fáceis de revisar. */
export const SIMULATOR_CONFIG = {
  /** R$ por kWh */
  tariffPerKwh: 0.95,
  /** horas de sol pleno por dia */
  sunHoursPerDay: 4.5,
  daysPerMonth: 30,
  /** R$ por Wp instalado */
  pricePerWp: 4.2,
  /** potência de um painel, em Wp */
  panelWp: 550,
  /** rendimento do sistema, já com as perdas */
  performanceRatio: 0.8,
  /** parte da conta que dá para compensar */
  maxOffsetRatio: { casa: 0.95, negocio: 0.9, campo: 0.92 },
} as const satisfies Record<string, number | Record<Profile, number>>;
