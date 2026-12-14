# Tarefa 7 — Animações GSAP

Leia antes: `00-plano.md`. Use as skills `gsap-react`, `gsap-scrolltrigger`, `gsap-plugins` e `gsap-performance`; para julgar o resultado, `emil-design-eng` e `choreograph`. Depende da Tarefa 5.

**Arquivos:** `components/motion/gsap.ts` (registra ScrollTrigger e SplitText uma única vez, só no cliente), `components/motion/useReveal.ts`, alterações nas seções, `tests/components/motion/*.test.tsx`.

**Produz:** `useReveal(scope: RefObject<HTMLElement>, opts?: { stagger?: number; y?: number }): void`. Anima `[data-reveal]` dentro do scope; com reduced-motion, não anima nada.

Animações (todas dentro de `gsap.matchMedia()`, com o ramo `(prefers-reduced-motion: no-preference)`):
- Hero: SplitText por linhas no h1 (y 100% → 0, stagger 0.08, `power3.out`, 0.9 s); ao trocar de perfil, nova entrada curta (0.4 s).
- Stats: contadores de 0 até o valor ao entrar na tela (1.2 s, `power2.out`).
- HowItWorks: seção com pin + scrub, os 4 passos avançam com a rolagem e uma linha de progresso preenche; abaixo de 768 px, vira reveal simples sem pin.
- Demais seções: `useReveal` com y 24 e stagger 0.06.
- Apenas transform e opacity. Usar `useGSAP` com `scope` para limpar ao desmontar.

- [ ] Passo 1: testes (jsdom, `matchMedia` mockado): com reduce, `useReveal` não chama `gsap.from`/`gsap.to` (spy) e os elementos ficam visíveis; sem reduce, chama `gsap.from` com os `[data-reveal]` do scope; ao desmontar, `ctx.revert` é chamado.
- [ ] Passo 2: `pnpm test` → falha.
- [ ] Passo 3: implementar.
- [ ] Passo 4: `pnpm test` → passa; conferir no navegador com reduced-motion ligado e desligado; sem saltos de layout (CLS ≈ 0).
- [ ] Passo 5: commit `feat: animações GSAP com respeito a reduced-motion`.
