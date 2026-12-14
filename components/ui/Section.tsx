import type { ReactNode } from "react";
import { Container } from "./Container";

type SectionProps = {
  id: string;
  tone?: "light" | "dark";
  children: ReactNode;
};

export function Section({ id, tone = "light", children }: SectionProps) {
  const toneClass = tone === "dark" ? "bg-petrol text-ice" : "bg-ice text-ink";
  return (
    <section id={id} className={`${toneClass} py-20 md:py-28`}>
      <Container>{children}</Container>
    </section>
  );
}
