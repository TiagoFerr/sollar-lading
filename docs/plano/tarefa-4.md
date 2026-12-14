# Tarefa 4 — Perfis e conteúdo

Leia antes: `00-plano.md`. Depende da Tarefa 2 (tipo `Profile`).

**Arquivos:** `features/profile/{types.ts,content.ts,ProfileProvider.tsx,ProfileSwitch.tsx}`, `tests/features/profile/*.test.tsx`.

**Produz:**
```ts
export type ProfileContent = { label: string; headline: string; subhead: string; stats: { value: number; suffix: string; label: string }[]; solutions: { title: string; text: string }[]; cases: { name: string; place: string; quote: string; savings: string }[] };
export const PROFILE_CONTENT: Record<Profile, ProfileContent>; // labels: 'Para sua casa' | 'Para seu negócio e usina' | 'Para o campo'
export function ProfileProvider(props: { children: React.ReactNode; initial?: Profile }): JSX.Element; // 'use client'
export function useProfile(): { profile: Profile; setProfile(p: Profile): void; content: ProfileContent };
export function ProfileSwitch(): JSX.Element; // radiogroup com 3 opções
```
Conteúdo fictício e plausível: 3 números, 3 soluções e 2 casos por perfil (agro: irrigação, granjas, cooperativas; negócio: usinas de solo, autoconsumo remoto, mercado livre). O perfil inicial é `'casa'`.

- [ ] Passo 1: testes:
  - `PROFILE_CONTENT` tem as 3 chaves e cada perfil tem exatamente 3 números, 3 soluções e 2 casos.
  - `ProfileSwitch` dentro do provider: `getByRole('radiogroup')` com 3 `radio`; clicar em "Para o campo" deixa esse radio com `aria-checked="true"`, e um consumidor de teste passa a mostrar `content.headline` do campo.
  - `useProfile` fora do provider lança um erro com a mensagem "useProfile precisa de ProfileProvider".
- [ ] Passo 2: `pnpm test` → falha.
- [ ] Passo 3: implementar. O switch é navegável pelo teclado (setas).
- [ ] Passo 4: `pnpm test --coverage` → passa, com `features/` ≥ 80%.
- [ ] Passo 5: commit `feat: perfis Casa/Negócio/Campo com conteúdo`.
