# Tarefa 1 — Base do projeto

Leia antes: `00-plano.md` (restrições globais) e o spec.

**Arquivos:** criar o projeto em `C:\Users\tiago.sobrinho\Documents\solar-landing`; `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `components/ui/{Button,Section,Container}.tsx`, `vitest.config.ts`, `vitest.setup.ts`, `tests/smoke.test.tsx`.

**Produz:** `Button` (`variant: 'primary' | 'ghost'`, `href?: string`, demais props de `<button>`), `Section` (`id: string`, `tone?: 'light' | 'dark'`, `children`), `Container` (`children`). Tokens do Tailwind: `--color-ice` (#F5F7FA), `--color-petrol` (#0F3D56), `--color-sun` (#FF7A1A), `--color-ink` (#14212B); fontes `--font-display` e `--font-body`.

- [ ] Passo 1: `pnpm create next-app@latest solar-landing --ts --tailwind --eslint --app --no-src-dir --import-alias "@/*"`; `git init`. Confirmar que não há `output: 'export'` no `next.config.ts`.
- [ ] Passo 2: instalar as dependências de teste (`vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @vitest/coverage-v8`) e criar o script `"test": "vitest run"`.
- [ ] Passo 3: escrever `tests/smoke.test.tsx`: renderiza `<Button variant="primary">Simular economia</Button>` e verifica que `getByRole('button', { name: 'Simular economia' })` existe. Com `href`, deve renderizar um link (`getByRole('link')`).
- [ ] Passo 4: `pnpm test` → falha (componente inexistente).
- [ ] Passo 5: implementar os tokens em `globals.css` (`@theme`), as fontes no `layout.tsx` (`lang="pt-BR"`, metadata com título "Heliora Energia — Energia solar para casa, negócio e campo") e os três componentes de `ui/`.
- [ ] Passo 6: `pnpm test` → passa; `pnpm build` → sem erros; `pnpm start` sobe e `/` responde 200 (renderizado no servidor).
- [ ] Passo 7: commit `chore: scaffold Next.js com tokens da Heliora e Vitest`.
