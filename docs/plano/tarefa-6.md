# Tarefa 6 — Simulador e formulário na tela

Leia antes: `00-plano.md`. Depende das Tarefas 2, 3, 4 e 5.

**Arquivos:** `features/simulator/Simulator.tsx`, `features/quote/QuoteForm.tsx`, `app/page.tsx` (preencher `#simulador` e `#orcamento`), `tests/features/{simulator,quote}/*.test.tsx`.

**Consome:** `parseBRL` e `simulate` (Tarefa 2); `submitQuote` e `QuoteState` (Tarefa 3); `useProfile` (Tarefa 4).
**Produz:** `Simulator()` e `QuoteForm(props: { defaultBill?: number })`. O resultado da simulação é compartilhado com o formulário via `?conta=` no hash ou via contexto. Escolha: um `SimulationContext` simples dentro de `features/simulator`.

Simulador: campo "Valor médio da sua conta de luz", botão "Calcular economia", resultado com economia mensal e anual, kWp, número de painéis, investimento estimado e retorno em anos (formato `Intl.NumberFormat('pt-BR')`), além do CTA "Quero meu orçamento" → `#orcamento`. Recalcula sozinho quando o perfil muda e já existe um valor válido.
Formulário: `useActionState(submitQuote, { status: 'idle' })`; campos `name`, `phone`, `city`, `monthlyBill` (pré-preenchido pelo simulador) e `profile` (hidden, vindo do perfil atual); erros por campo com `aria-describedby`; botão desabilitado enquanto `pending`; mensagem de sucesso substitui o formulário.

- [ ] Passo 1: testes:
  - Digitar "R$ 500,00" e calcular → mostra "R$ 475,00" (economia mensal, perfil casa).
  - Digitar "0" → mostra "Informe um valor maior que zero" e não exibe resultado.
  - Com resultado na tela, trocar para "Para seu negócio e usina" → a economia mensal muda para "R$ 450,00".
  - QuoteForm com action mockada retornando `fieldErrors.phone` → a mensagem aparece e os outros campos mantêm o valor.
  - Enquanto a action está pendente, o botão "Pedir orçamento" fica `disabled`.
  - O hidden `profile` reflete o perfil atual.
- [ ] Passo 2: `pnpm test` → falha.
- [ ] Passo 3: implementar.
- [ ] Passo 4: `pnpm test --coverage` → passa (≥ 80%); `pnpm build && pnpm start`, enviar o formulário real e ver o `[lead]` no terminal.
- [ ] Passo 5: commit `feat: simulador e formulário de orçamento na página`.
