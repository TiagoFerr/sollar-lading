export type Profile = "casa" | "negocio" | "campo";

export const PROFILES: readonly Profile[] = ["casa", "negocio", "campo"] as const;

export type ProfileContent = {
  label: string;
  headline: string;
  subhead: string;
  stats: { value: number; suffix: string; label: string }[];
  solutions: { title: string; text: string }[];
  cases: { name: string; place: string; quote: string; savings: string }[];
};
