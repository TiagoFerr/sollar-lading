# Tarefa 9 — Acabamento: celular, desempenho e README

Leia antes: `00-plano.md`. Use as skills `mobile-native`, `break-ui` e `review-animations`. Depende de todas as anteriores.

**Arquivos:** ajustes pontuais nos componentes, `app/layout.tsx` (viewport, `theme-color`, metadata OG), `README.md`.

- [ ] Passo 1: revisar em 375 px, 768 px e 1440 px: inputs com fonte ≥ 16 px (sem zoom no iOS), `100dvh` no lugar de `100vh`, safe-area no StickyCta, alvos de toque ≥ 44 px, sem scroll horizontal.
- [ ] Passo 2: passar dados extremos (nome longo, conta de R$ 999.999,99) no simulador e no formulário; corrigir o que quebrar.
- [ ] Passo 3: `pnpm build && pnpm start`; rodar o Lighthouse mobile em `/` → desempenho ≥ 80 e acessibilidade ≥ 90. Registrar os números no README.
- [ ] Passo 4: README: o que é (demonstração, marca fictícia), como rodar (`pnpm i`, `pnpm dev`, `pnpm build && pnpm start`), onde mudar as premissas do simulador (`lib/simulator/config.ts`) e onde ligar a integração do lead (`server/quote/actions.ts`).
- [ ] Passo 5: `pnpm test --coverage` (≥ 80%) e `pnpm lint` limpos; commit `chore: acabamento mobile, desempenho e README`.
