"use client";

import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { HeroScene } from "@/components/three/HeroScene";
import { useProfile } from "@/features/profile/ProfileProvider";

export function Hero() {
  const { content } = useProfile();
  return (
    <section id="hero" className="relative flex min-h-[100svh] items-start overflow-hidden bg-night md:items-center">
      {/* fundo: cidade ao entardecer, luzes de janelas e postes desfocadas (só CSS, não pesa) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[radial-gradient(ellipse_at_65%_40%,#14485a_0%,#0c3347_45%,#082433_100%)]">
        <span className="absolute -right-24 top-[-6rem] h-[28rem] w-[28rem] rounded-full bg-[#2a6f95]/35 blur-3xl" />
        <span className="absolute right-[18%] top-[12%] h-72 w-72 rounded-full bg-[#3b5f9a]/25 blur-3xl" />
        <span className="absolute -bottom-24 right-[-4rem] h-[26rem] w-[34rem] rounded-full bg-[#16465c]/60 blur-3xl" />
        <span className="absolute bottom-[8%] left-[38%] h-64 w-64 rounded-full bg-[#245e7a]/40 blur-3xl" />
        <span className="absolute right-[12%] top-[20%] h-10 w-10 rounded-full bg-sun/50 blur-xl" />
        <span className="absolute right-[34%] top-[8%] h-6 w-6 rounded-full bg-sun/40 blur-lg" />
        <span className="absolute bottom-[22%] right-[6%] h-8 w-8 rounded-full bg-ice/30 blur-lg" />
        <span className="absolute left-[48%] top-[30%] h-5 w-5 rounded-full bg-sun/30 blur-md" />
      </div>
      <HeroScene />
      {/* véu para o texto ler bem sobre a cena */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-night via-night/75 via-30% to-transparent to-60% md:bg-gradient-to-r md:from-night md:via-night/60 md:via-30% md:to-transparent md:to-55%"
      />
      <Container>
        <div className="relative z-10 flex max-w-xl flex-col gap-6 pb-24 pt-32 md:pb-16">
          <h1 className="m-0 font-display text-4xl font-bold leading-[1.06] tracking-tight text-ice sm:text-5xl md:text-6xl">
            {content.headline}
          </h1>
          <p className="m-0 max-w-[30rem] text-lg leading-relaxed text-ice/80">{content.subhead}</p>
          <div>
            <Button href="#simulador">Simular minha economia</Button>
          </div>
        </div>
      </Container>
      <a
        href="#solucoes"
        className="absolute bottom-6 left-6 z-10 inline-flex min-h-11 items-center gap-2 rounded-full bg-night/70 px-4 text-sm font-medium text-ice/90 md:left-[max(1.5rem,calc((100vw-80rem)/2+2rem))] transition-colors hover:text-sun focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sun"
      >
        Role para ver como funciona
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="animate-bounce motion-reduce:animate-none">
          <path d="M8 3v10M3 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </a>
    </section>
  );
}
