# Tarefa 3 — Orçamento no servidor

Leia antes: `00-plano.md`. Depende da Tarefa 2 (tipo `Profile`).

**Arquivos:** `server/quote/schema.ts`, `server/quote/actions.ts`, `tests/server/quote/actions.test.ts`.

**Produz:**
```ts
export const quoteSchema: z.ZodObject<{ name; phone; profile; monthlyBill; city }>;
// name: 2–80 caracteres (trim); phone: só dígitos após limpeza, 10 ou 11 (com DDD); profile: Profile;
// monthlyBill: número > 0 (aceita string BR via parseBRL); city: 2–80 caracteres
export type QuoteState = { status: 'idle' | 'success' | 'error'; message?: string; fieldErrors?: Partial<Record<'name'|'phone'|'profile'|'monthlyBill'|'city', string>> };
export async function submitQuote(prev: QuoteState, formData: FormData): Promise<QuoteState>; // 'use server'
```
Em caso de sucesso: `console.info('[lead]', dados validados)` e retorna `{ status: 'success', message: 'Recebemos seu pedido! Um especialista fala com você em até 1 dia útil.' }`. Em caso de erro: `status: 'error'`, com uma mensagem em português por campo. Deixar um comentário `// TODO integração: e-mail/CRM/banco` no ponto do log.

- [ ] Passo 1: testes:
  - FormData válido (`phone: '(11) 98765-4321'`, `monthlyBill: 'R$ 800,00'`) → `success`.
  - `phone: '98765-4321'` (sem DDD) → `error`, com `fieldErrors.phone` definido.
  - `phone: 'abc'` → `error`; `name: 'A'` → `fieldErrors.name`; `monthlyBill: '0'` → `fieldErrors.monthlyBill`.
  - `profile: 'outro'` → `fieldErrors.profile`.
- [ ] Passo 2: `pnpm add zod`; `pnpm test` → falha.
- [ ] Passo 3: implementar o schema e a action.
- [ ] Passo 4: `pnpm test --coverage` → passa, com `server/` ≥ 80%.
- [ ] Passo 5: commit `feat: Server Action de orçamento com validação zod`.
