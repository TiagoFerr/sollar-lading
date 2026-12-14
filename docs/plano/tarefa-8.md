# Tarefa 8 — Peça 3D

Leia antes: `00-plano.md`. Pode consultar a skill `img2threejs`, apenas no modo procedural. Depende das Tarefas 5 e 7.

**Arquivos:** `components/three/SolarScene.tsx` (`'use client'`), `components/three/SolarSceneLazy.tsx`, `components/sections/Hero.tsx` (usar no `#hero-3d`), `tests/components/three/SolarSceneLazy.test.tsx`.

**Produz:** `SolarSceneLazy()`, que faz `dynamic(() => import('./SolarScene'), { ssr: false, loading: () => <div aria-hidden className="poster"/> })`.

Cena: grade de 3×4 painéis (box finos, material azul-petróleo escuro com linhas de célula em textura procedural via `CanvasTexture`) sobre estrutura metálica inclinada a 20°; luz direcional quente (tom do laranja-sol #FF7A1A) simulando o sol. Ao rolar o hero (ScrollTrigger scrub ligado a um ref), os painéis "assentam" um a um (y e rotação) e o sol varre o reflexo. `dpr={[1, 1.5]}`, `frameloop="demand"` quando parada, sem sombras pesadas. Com reduced-motion, mostrar a cena montada e estática. Só montar o Canvas quando `#hero-3d` estiver visível (IntersectionObserver).
Pôster de fallback: gradiente com o mesmo enquadramento, para não haver salto de layout.

- [ ] Passo 1: teste: `SolarSceneLazy` renderiza o pôster `aria-hidden` no SSR/jsdom, e o Canvas não é importado de forma síncrona (mock de `next/dynamic`).
- [ ] Passo 2: `pnpm add three @react-three/fiber @react-three/drei`; `pnpm test` → falha.
- [ ] Passo 3: implementar.
- [ ] Passo 4: `pnpm test` → passa; `pnpm build` → o chunk do three fica fora do bundle inicial (conferir na saída do build); 60 fps visualmente no desktop e sem travar no celular.
- [ ] Passo 5: commit `feat: cena 3D procedural de painéis no hero`.
