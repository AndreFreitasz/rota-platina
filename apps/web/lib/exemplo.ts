// Dados de exemplo, iguais aos do protótipo. Usados enquanto a API não estiver configurada.
import type { EtapaRoteiro, Jogo, ProximoPasso, ResumoRoteiro } from "./tipos";

export const jogosExemplo: Jogo[] = [
  {
    id: "NPWR99999_00",
    nome: "Lâmina do Norte",
    plataforma: "PS5",
    progresso: 71,
    conquistados: { bronze: 21, prata: 8, ouro: 3, platina: 0 },
    total: { bronze: 28, prata: 11, ouro: 5, platina: 1 },
    guia_completo: true,
    titulo_id: "PPSA99999",
    horas: 52,
    tema: "fantasia",
    cor_base: "#0f1e33",
    cor_destaque: "#9ccbff",
  },
  {
    id: "NPWR99997_00",
    nome: "Cidade Submersa",
    plataforma: "PS5",
    progresso: 100,
    atualizado_em: "2026-11-28T22:10:00Z",
    conquistados: { bronze: 26, prata: 8, ouro: 3, platina: 1 },
    total: { bronze: 26, prata: 8, ouro: 3, platina: 1 },
    guia_completo: true,
    titulo_id: "CUSA99997",
    horas: 41,
    tema: "narrativa",
    cor_base: "#0c2a2a",
    cor_destaque: "#6fe0c8",
  },
  {
    id: "NPWR99998_00",
    nome: "Órbita 7",
    plataforma: "PS5",
    progresso: 10,
    conquistados: { bronze: 5, prata: 0, ouro: 0, platina: 0 },
    total: { bronze: 38, prata: 8, ouro: 4, platina: 1 },
    guia_completo: false,
    titulo_id: "PPSA99998",
    horas: 12,
    tema: "retro",
    cor_base: "#22143a",
    cor_destaque: "#c59bff",
  },
  // Platinados: aparecem na estante e têm celebração no modo demonstração.
  {
    id: "NPWR99996_00",
    nome: "Lâmina do Norte II",
    plataforma: "PS5",
    progresso: 100,
    conquistados: { bronze: 30, prata: 10, ouro: 6, platina: 1 },
    total: { bronze: 30, prata: 10, ouro: 6, platina: 1 },
    guia_completo: true,
    atualizado_em: "2026-09-14T21:00:00Z",
    titulo_id: "PPSA99990",
    horas: 61,
    tema: "acao",
    cor_base: "#2b1414",
    cor_destaque: "#ff9b8a",
  },
  {
    id: "NPWR99995_00",
    nome: "Maré Alta",
    plataforma: "PS4",
    progresso: 100,
    conquistados: { bronze: 24, prata: 8, ouro: 4, platina: 1 },
    total: { bronze: 24, prata: 8, ouro: 4, platina: 1 },
    guia_completo: false,
    atualizado_em: "2026-07-03T18:00:00Z",
    titulo_id: "CUSA99995",
    horas: 34,
    tema: "ludico",
    cor_base: "#0e3b3a",
    cor_destaque: "#7fe3d2",
  },
];

export const passosExemplo: ProximoPasso[] = [
  {
    titulo: "Pegue os 3 colecionáveis da Ponte de Gelo",
    detalhe: "Dois ficam atrás da cachoeira congelada. O terceiro está no baú do guarda, na torre leste.",
    pontos_de_atencao: ["Perdível no Capítulo 6: fale com o ferreiro antes de cruzar o portão."],
    pergunta: "Em que capítulo você está?",
  },
  {
    titulo: "Derrote o Guardião sem usar poções",
    detalhe: "Vale o troféu Mão Firme. Se falhar, recarregue o último ponto de salvamento.",
    pontos_de_atencao: [],
  },
  {
    titulo: "Fale com o ferreiro antes do portão",
    detalhe: "Abre a missão secundária do Capítulo 6. Depois do portão, ela some.",
    pontos_de_atencao: ["Esse é o último momento para o troféu Palavra do Ferreiro."],
  },
];

export const resumoExemplo: ResumoRoteiro = { dificuldade: 4, tempo: "50–60 h", jogadas: 1, perdiveis: 2, online: false };

export const roteiroExemplo: EtapaRoteiro[] = [
  {
    numero: 1, titulo: "História principal", nivel: "bronze", feitos: 11, total: 14,
    descricao: "Jogue a história no seu ritmo. Há 2 troféus perdíveis no caminho, e o guia avisa antes de cada ponto sem volta.",
    trofeus: [
      { id: 1, nivel: "bronze", nome: "Primeiro Passo", descricao: "Termine o prólogo", conquistado: true },
      { id: 2, nivel: "bronze", nome: "Ponte Atravessada", descricao: "Chegue ao fim da Ponte de Gelo", conquistado: true },
      { id: 3, nivel: "ouro", nome: "Mão Firme", descricao: "Derrote o Guardião sem usar poções", conquistado: false },
      { id: 4, nivel: "prata", nome: "Palavra do Ferreiro", descricao: "Faça a missão do ferreiro antes do portão", conquistado: false, perdivel: true },
      { id: 5, nivel: "ouro", nome: "Sem Volta", descricao: "Escolha o destino de Halvar", conquistado: false, perdivel: true },
    ],
  },
  {
    numero: 2, titulo: "Missões secundárias", nivel: "prata", feitos: 5, total: 9,
    descricao: "Com a história terminada, volte aos vilarejos. Todos os pedidos continuam disponíveis depois do final.",
    trofeus: [
      { id: 6, nivel: "prata", nome: "Amigo do Vilarejo", descricao: "Ajude 10 moradores", conquistado: false, progresso: "7/10" },
      { id: 7, nivel: "prata", nome: "Caçador de Lendas", descricao: "Derrote as 3 feras lendárias", conquistado: false, progresso: "1/3" },
    ],
  },
  {
    numero: 3, titulo: "Colecionáveis", nivel: "ouro", feitos: 7, total: 10,
    descricao: "Mapa liberado? Hora de pegar o que ficou para trás. O guia marca cada item no mapa.",
    trofeus: [
      { id: 8, nivel: "prata", nome: "Colecionador do Gelo", descricao: "Encontre os 24 cristais", conquistado: false, progresso: "22/24" },
      { id: 9, nivel: "bronze", nome: "Bestiário", descricao: "Registre 40 criaturas", conquistado: false, progresso: "31/40" },
    ],
  },
  {
    numero: 4, titulo: "Limpeza e troféus diversos", nivel: "ouro", feitos: 9, total: 11,
    descricao: "Troféus de uma tarefa só. Muitos saem naturalmente enquanto você joga.",
    trofeus: [
      { id: 10, nivel: "bronze", nome: "Lâmina Afiada", descricao: "Melhore uma arma ao máximo", conquistado: true },
      { id: 11, nivel: "prata", nome: "Mestre Ferreiro", descricao: "Forje uma arma lendária", conquistado: false },
    ],
  },
  {
    numero: 5, titulo: "Platina", nivel: "platina", feitos: 0, total: 1,
    descricao: "Tudo feito? A platina aparece sozinha. Hora de comemorar.",
    trofeus: [{ id: 0, nivel: "platina", nome: "Senhor do Norte", descricao: "Conquiste todos os troféus", conquistado: false }],
  },
];

export const perfilExemplo = {
  nome: "André Freitas",
  onlineId: "[seu ID]",
  bio: "Caçador de platinas. Prefiro RPG e terror, e nunca deixo perdível para trás.",
  platinas: 28,
  jogos: 64,
  horas: 1240,
  estante: [
    { nome: "Lâmina do Norte", data: "hoje", nova: true, cor: "#1D3557" },
    { nome: "Lâmina do Norte II", data: "set. 2026", cor: "#2B3A55" },
    { nome: "Casa Vazia", data: "ago. 2026", cor: "#3A2B2B" },
    { nome: "Maré Alta", data: "jul. 2026", cor: "#0E3B3A" },
    { nome: "Areias de Ouro", data: "mai. 2026", cor: "#3D3420" },
  ],
  conquistas: [
    { titulo: "10 platinas", detalhe: "Desbloqueada em mar. 2026", feito: true },
    { titulo: "25 platinas", detalhe: "Desbloqueada em out. 2026", feito: true },
    { titulo: "50 platinas", detalhe: "28 de 50", feito: false, progresso: 0.56 },
  ],
  horasPorJogo: [
    { nome: "Lâmina do Norte II", horas: 61, platinado: true },
    { nome: "Lâmina do Norte", horas: 52, platinado: true },
    { nome: "Cidade Submersa", horas: 41, platinado: false },
    { nome: "Casa Vazia", horas: 27, platinado: true },
    { nome: "Órbita 7", horas: 12, platinado: false },
  ],
};
