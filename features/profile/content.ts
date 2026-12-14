import type { Profile, ProfileContent } from "./types";

export const PROFILE_CONTENT: Record<Profile, ProfileContent> = {
  casa: {
    label: "Para sua casa",
    headline: "Seu telhado produz. Sua conta de luz encolhe.",
    subhead:
      "Veja o caminho da energia, do painel até a tomada, e simule em 30 segundos quanto sua família economiza.",
    stats: [
      { value: 1200, suffix: "+", label: "casas atendidas" },
      { value: 92, suffix: "%", label: "de economia média na conta" },
      { value: 25, suffix: " anos", label: "de garantia nos painéis" },
    ],
    solutions: [
      { title: "Kit residencial", text: "Painéis, inversor e instalação dimensionados para o consumo da sua casa." },
      { title: "Financiamento facilitado", text: "Parcelas que cabem no valor que você já paga de energia." },
      { title: "Monitoramento no celular", text: "Acompanhe quanto o telhado produz, dia a dia, pelo app." },
    ],
    cases: [
      {
        name: "Marina Alves",
        place: "Casa em Campinas, SP",
        quote: "A primeira conta depois da instalação veio com quase nada de energia a pagar.",
        savings: "R$ 780 por mês",
      },
      {
        name: "Carlos Mendes",
        place: "Sobrado em Curitiba, PR",
        quote: "Instalaram em dois dias e eu acompanho tudo pelo celular.",
        savings: "R$ 540 por mês",
      },
    ],
  },
  negocio: {
    label: "Para seu negócio e usina",
    headline: "Energia própria para o seu negócio crescer sem a conta pesar.",
    subhead:
      "Autoconsumo, usina de solo e mercado livre: projetos de médio e grande porte, do estudo à operação.",
    stats: [
      { value: 48, suffix: " MWp", label: "instalados em empresas" },
      { value: 310, suffix: "+", label: "negócios atendidos" },
      { value: 4, suffix: " anos", label: "de retorno médio do investimento" },
    ],
    solutions: [
      { title: "Usinas de solo", text: "Geração em escala, em terreno próprio ou arrendado, com projeto e obra completos." },
      { title: "Autoconsumo remoto", text: "Produza em um local e abata a energia nas contas de várias unidades." },
      { title: "Mercado livre", text: "Estratégia de compra de energia combinada com geração própria." },
    ],
    cases: [
      {
        name: "Distribuidora Aurora",
        place: "Galpão logístico em Betim, MG",
        quote: "O custo de energia deixou de ser a maior surpresa do nosso mês.",
        savings: "R$ 21 mil por mês",
      },
      {
        name: "Rede Vitta Supermercados",
        place: "Três lojas em Goiânia, GO",
        quote: "Geramos em um terreno e abatemos a conta das três lojas.",
        savings: "R$ 38 mil por mês",
      },
    ],
  },
  campo: {
    label: "Para o campo",
    headline: "A irrigação e a granja funcionando com a energia do sol.",
    subhead:
      "Sistemas para propriedades rurais: bombas de irrigação, granjas e cooperativas, com projeto pensado para a lavoura.",
    stats: [
      { value: 380, suffix: "+", label: "propriedades rurais atendidas" },
      { value: 70, suffix: "%", label: "menos gasto com energia na irrigação" },
      { value: 120, suffix: "x", label: "de prazo para financiar" },
    ],
    solutions: [
      { title: "Irrigação solar", text: "Energia para as bombas nas horas de maior sol, quando a lavoura mais precisa." },
      { title: "Granjas e aviários", text: "Ventilação e climatização com a conta de energia sob controle." },
      { title: "Cooperativas", text: "Projetos coletivos que dividem o investimento entre os associados." },
    ],
    cases: [
      {
        name: "Fazenda Santa Rita",
        place: "Irrigação por pivô em Luís Eduardo Magalhães, BA",
        quote: "A bomba roda de dia com a energia do próprio sol e a conta caiu muito.",
        savings: "R$ 14 mil por mês",
      },
      {
        name: "Cooperativa Vale Verde",
        place: "Granjas associadas em Chapecó, SC",
        quote: "Dividimos o projeto entre os associados e todos economizam.",
        savings: "R$ 26 mil por mês",
      },
    ],
  },
};
