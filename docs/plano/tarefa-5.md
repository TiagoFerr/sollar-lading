# Tarefa 5 — Seções da página (sem animação)

Leia antes: `00-plano.md` e o spec (seção "Estrutura da página"). Depende das Tarefas 1 e 4.

**Arquivos:** `components/sections/{Hero,Stats,Solutions,HowItWorks,Cases,Financing,Faq,FinalCta,StickyCta,WhatsAppButton}.tsx`, `app/page.tsx`, `tests/components/sections/page.test.tsx`.

**Consome:** `Section`, `Container` e `Button` (Tarefa 1); `useProfile` e `ProfileSwitch` (Tarefa 4).

Ordem em `page.tsx`, dentro de `ProfileProvider`: Hero (headline e subhead do perfil, ProfileSwitch e um espaço reservado `#hero-3d` com proporção fixa para a Tarefa 8) → Stats → Solutions → HowItWorks (4 passos: Visita técnica, Projeto, Instalação, Homologação) → `#simulador` (espaço reservado para a Tarefa 6) → Cases → Financing (financiamento em até 120x, garantia de 25 anos nos painéis, monitoramento por app) → Faq (5 perguntas, com `<details>`) → FinalCta (`#orcamento`, espaço reservado para a Tarefa 6). `StickyCta` ("Simular economia" → `#simulador`) fica fixo na base no celular e no topo no desktop; `WhatsAppButton` com link `https://wa.me/5500000000000`.
Seções que não dependem do perfil são Server Components; só as que leem o perfil levam `'use client'`.

- [ ] Passo 1: teste: renderizar `page` e verificar que existem os ids `simulador`, `orcamento`, `hero-3d`; que há 4 itens em "Como funciona"; que há 5 `details` no FAQ; e que trocar para "Para o campo" muda o `h1`.
- [ ] Passo 2: `pnpm test` → falha.
- [ ] Passo 3: implementar as seções com Tailwind, seguindo os tokens. Visual autoral: grid assimétrico, muito respiro, laranja-sol só em CTAs e destaques (regra 60/30/10).
- [ ] Passo 4: `pnpm test` → passa; `pnpm build` → ok.
- [ ] Passo 5: commit `feat: seções da landing`.
