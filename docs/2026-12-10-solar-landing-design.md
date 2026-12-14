# Landing page de energia solar — desenho

## Intenção e porquê
Site de **demonstração** de uma empresa de energia solar fictícia, com marca fixa. Serve de material de apresentação para conquistar empresas reais do setor como clientes. Precisa provar duas coisas a quem assiste:
1. **Impressiona:** visual e movimento de empresa grande e séria.
2. **Converte:** leva o visitante de forma clara até um pedido de orçamento ou contrato.

A empresa fictícia atende três frentes: **residencial**, **negócios e usinas completas** e **agro**.

## Objetivos
- Seletor de perfil logo no início (Casa / Negócio e Usina / Campo); textos, números e casos se adaptam ao perfil escolhido.
- Simulador de economia (conta de luz → estimativa de sistema, economia mensal/anual, retorno do investimento) que desemboca em um formulário de orçamento qualificado.
- Animações de rolagem marcantes (GSAP + ScrollTrigger) e uma peça 3D feita em código (painel ou usina que se monta durante a rolagem).
- Funciona bem no celular, porque deve ser mostrado em reuniões.

## Não objetivos
- Não troca de marca por cliente (sem tematização).
- Nenhuma integração externa ainda (e-mail, CRM, banco): o lead é validado no servidor e só fica registrado em log.
- Sem CMS, login ou painel administrativo.
- Sem modelo 3D realista ou gerado (Tripo/Blender) nesta versão.

## Anti-objetivos (fracasso mesmo que funcione)
- Parecer template genérico ou "feito por IA".
- Animação que trava no celular ou atrasa a leitura.
- Conversão escondida: o caminho até o orçamento precisa ficar sempre à vista.

## Abordagens consideradas
- **A) HTML estático + GSAP + Three.js:** mais leve e portátil, mas foge da stack que um cliente real usaria.
- **B) Next.js completo (SSR) + GSAP + React Three Fiber — ESCOLHIDA pelo usuário.** É a stack de produção e há planos de evoluir o projeto; em troca, exige build e hospedagem com Node.
- **C) Como A, com modelo 3D realista:** maior impacto, mas tem custo pago, arquivo pesado e risco no celular.

## Stack (decisões)
- Next.js (App Router) + TypeScript + Tailwind CSS — *minha decisão*.
- GSAP (`@gsap/react`, `useGSAP`), ScrollTrigger e SplitText.
- React Three Fiber + drei para a peça 3D procedural.
- **Next completo, com SSR** (sem `output: 'export'`), servido por `next start`/Node. Projeto preparado para crescer — *decisão do usuário*.
- Organização em camadas para o futuro — *minha decisão*: `app/` (rotas), `components/` (UI), `features/` (simulador, orçamento), `lib/` (regras e config), `server/` (actions e serviços).
- Formulário de orçamento via **Server Action**, com validação zod no servidor; por enquanto só registra o lead em log e responde com sucesso. Ponto pronto para ligar a e-mail, CRM ou banco depois.
- Componentes de servidor por padrão; GSAP e 3D só em componentes de cliente, e o 3D carregado via `dynamic(..., { ssr: false })`.
- Respeita `prefers-reduced-motion` via `gsap.matchMedia()`.

## Estrutura da página (proposta minha)
1. **Hero:** título forte, a peça 3D e o seletor de perfil.
2. **Números de prova:** MW instalados, clientes, anos (fictícios), com contadores animados.
3. **Soluções por perfil:** conteúdo que muda conforme o perfil escolhido.
4. **Como funciona:** 4 passos (visita → projeto → instalação → homologação), em seção fixa na tela com o scroll controlando a animação (pin + scrub).
5. **Simulador de economia:** leva ao formulário.
6. **Casos e obras:** cartões com depoimentos fictícios.
7. **Financiamento e garantias.**
8. **Perguntas frequentes.**
9. **Chamada final + formulário de orçamento** (nome, telefone, perfil, valor da conta, cidade).
- CTA fixo ("Simular economia") sempre visível; botão de WhatsApp fictício.

## Decisões deixadas a quem construir
- Paleta 60/30/10 — *decisão do usuário* (opção "Céu limpo"): 60% branco-gelo `#F5F7FA` (fundos), 30% azul-petróleo `#0F3D56` (faixas, títulos, 3D), 10% laranja-sol `#FF7A1A` (só CTAs, números de destaque e o sol); texto `#14212B`; texto sobre laranja: `#14212B` (contraste ~6,7:1, decisão do usuário).
- Nome e logo da marca fictícia.
- Fórmulas do simulador: usar premissas plausíveis do Brasil (ex.: tarifa ~R$0,95/kWh, ~4,5 h de sol pleno/dia) e deixá-las isoladas em um arquivo de configuração.
- Imagens: fotos licenciadas de banco gratuito ou ilustrações.

## Restrições
- Pasta do código: `C:\Users\tiago.sobrinho\Documents\solar-landing` (a confirmar). Este documento fica fora do repositório.
- Lighthouse mobile em desempenho ≥ 80; a peça 3D carrega sob demanda (lazy).
