# Landing Heliora Energia — Plano de implementação

> **Para agentes:** use superpowers:subagent-driven-development ou superpowers:executing-plans. Cada `tarefa-N.md` é autossuficiente. Execute **uma tarefa por sessão** e pare ao final dela.

**Objetivo:** landing page de demonstração de uma empresa solar fictícia ("Heliora Energia"), com três perfis (Casa / Negócio e Usina / Campo), simulador de economia, orçamento via Server Action, animações GSAP e uma peça 3D procedural.

**Arquitetura:** Next.js App Router completo (SSR, sem export estático). Server Components por padrão; GSAP e R3F apenas em Client Components; o 3D entra via `dynamic(..., { ssr: false })`. Regras puras ficam em `lib/` e `features/`, testadas com Vitest.

**Stack:** Next.js 15 + React 19, TypeScript strict, Tailwind CSS v4, GSAP 3 (`@gsap/react`, ScrollTrigger, SplitText), three + @react-three/fiber + @react-three/drei, zod, Vitest + @testing-library/react + jsdom, pnpm.

**Spec:** `docs/2026-12-10-solar-landing-design.md` (dentro do repositório)

**Código:** `C:\Users\tiago.sobrinho\Documents\solar-landing` (repositório git próprio; plano, spec e protótipo ficam em `docs/` dentro dele).

## Restrições globais
- Next completo com SSR; **nunca** usar `output: 'export'`.
- Marca fictícia fixa: **Heliora Energia**. Paleta 60/30/10 (decisão do usuário): 60% `#F5F7FA` gelo (fundos), 30% `#0F3D56` petróleo (faixas, títulos, 3D), 10% `#FF7A1A` sol (apenas CTAs, números de destaque, o sol). Texto `#14212B`; texto sobre laranja em `#14212B` (nunca branco: contraste insuficiente). Respeitar a proporção: laranja nunca em fundos grandes. Tipografia: `Inter Tight` (títulos) e `Inter` (texto) via `next/font`.
- Todo texto da interface em português do Brasil, com acentuação correta.
- Premissas do simulador ficam isoladas em `lib/simulator/config.ts`: tarifa de R$ 0,95/kWh, 4,5 h de sol pleno por dia, 30 dias, R$ 4,20/Wp, painel de 550 Wp, rendimento de 0,80.
- Cobertura ≥ 80% em `lib/`, `features/` e `server/` (`pnpm test --coverage`).
- Respeitar `prefers-reduced-motion` em toda animação (`gsap.matchMedia()`).
- Lighthouse mobile com desempenho ≥ 80.
- Commits pequenos, com a linha `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Antes de cada tarefa, mostrar o escopo dela com um diagrama e esperar o OK do usuário.

## Mapa de arquivos
```
app/layout.tsx, app/page.tsx, app/globals.css
components/ui/        Button, Section, Container
components/sections/  Hero, Stats, Solutions, HowItWorks, Cases, Financing, Faq, FinalCta, StickyCta, WhatsAppButton
components/three/     SolarScene.tsx (cliente), SolarSceneLazy.tsx
components/motion/    useReveal.ts, gsap.ts (registro de plugins)
features/profile/     ProfileProvider.tsx, ProfileSwitch.tsx, content.ts, types.ts
features/simulator/   Simulator.tsx
features/quote/       QuoteForm.tsx
lib/simulator/        config.ts, simulate.ts
server/quote/         schema.ts, actions.ts
tests/                espelha as pastas acima
```

## Tarefas
1. Base do projeto: scaffold, tokens da marca e testes funcionando → `tarefa-1.md`
2. Cálculo do simulador → `tarefa-2.md`
3. Orçamento no servidor (schema + Server Action) → `tarefa-3.md`
4. Perfis e conteúdo → `tarefa-4.md`
5. Seções da página (sem animação) → `tarefa-5.md`
6. Simulador e formulário na tela → `tarefa-6.md`
7. Animações GSAP → `tarefa-7.md`
8. Peça 3D → `tarefa-8.md`
9. Acabamento: celular, desempenho e README → `tarefa-9.md`

## Pontos de atenção na revisão
1. Conta de luz digitada como "R$ 1.250,50", vazia, zero ou negativa: o simulador deve aceitar o formato brasileiro e recusar valores ≤ 0 com mensagem clara (Tarefa 2 e Tarefa 6).
2. Telefone com máscara, sem DDD ou com letras: o servidor recusa e o campo mostra o erro, sem perder o restante do formulário (Tarefa 3 e Tarefa 6).
3. Formulário enviado duas vezes seguidas: o botão fica desabilitado enquanto o envio está pendente (Tarefa 6).
4. `prefers-reduced-motion` ligado: o conteúdo aparece já no lugar, sem pin nem scrub, e o 3D fica estático (Tarefa 7 e Tarefa 8).
5. Troca de perfil depois de simular: o resultado é recalculado com a premissa do novo perfil, e o perfil segue junto no orçamento (Tarefa 4 e Tarefa 6).
