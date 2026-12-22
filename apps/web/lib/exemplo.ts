// Dados de exemplo, iguais aos do protótipo. Usados enquanto a API não estiver configurada.
import type { EtapaRoteiro, Fonte, Jogo, ProximoPasso, RespostaEspecialista, ResumoRoteiro, Video } from "./tipos";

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
    trofeu_id: 8,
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

export const resumoExemplo: ResumoRoteiro = {
  dificuldade: 4,
  tempo: "50–60 h",
  jogadas: 1,
  perdiveis: 2,
  online: false,
  dicas: [
    "Faça a missão do ferreiro antes de abrir o portão norte: depois ela some.",
    "Guarde um save manual antes da escolha de Halvar no capítulo 6.",
    "Os cristais ficam marcados no mapa depois de comprar o Mapa do Cartógrafo.",
  ],
};

export const fontesExemplo: Fonte[] = [{ titulo: "Guia de troféus (exemplo)", url: "https://example.com/guia-lamina-do-norte" }];
export const videosExemplo: Video[] = [];

export const respostaExemplo: RespostaEspecialista = {
  resposta:
    "A linha do ferreiro tem 3 partes e precisa terminar antes de você abrir o portão norte, no capítulo 4. Depois disso o ferreiro vai embora e o troféu Palavra do Ferreiro fica perdido até um novo jogo.",
  passos: [
    "Fale com Brann na forja da Vila do Gelo e aceite Aço Antigo.",
    "Pegue os 3 lingotes na mina abandonada, a leste da vila: o terceiro fica atrás da parede rachada.",
    "Volte à forja e aceite Lâmina Prometida; leve a espada ao santuário do lago.",
    "Entregue a espada a Brann antes de abrir o portão norte.",
  ],
  onde: "Vila do Gelo e mina abandonada, capítulo 3",
  tempo: "cerca de 1 h 30",
  perdiveis: ["Se abrir o portão norte antes de terminar, a missão some."],
  fontes: fontesExemplo,
  videos: [],
};

export const roteiroExemplo: EtapaRoteiro[] = [
  {
    numero: 1, titulo: "História principal", nivel: "bronze", feitos: 11, total: 14, horas: "20–25 h", onde: "Capítulos 1 a 8",
    descricao: "Jogue a história no seu ritmo. Há 2 troféus perdíveis no caminho, e o guia avisa antes de cada ponto sem volta.",
    trofeus: [
      { id: 1, nivel: "bronze", nome: "Primeiro Passo", descricao: "Termine o prólogo", conquistado: true, como: "Sai sozinho ao terminar o prólogo, na Vila do Gelo." },
      { id: 2, nivel: "bronze", nome: "Ponte Atravessada", descricao: "Chegue ao fim da Ponte de Gelo", conquistado: true, como: "História do capítulo 2: atravesse a ponte e fale com a sentinela." },
      { id: 3, nivel: "ouro", nome: "Mão Firme", descricao: "Derrote o Guardião sem usar poções", conquistado: false, como: "Capítulo 4. Leve o escudo de carvalho e esquive para a esquerda no golpe de cima; tire as poções do atalho antes da luta." },
      { id: 4, nivel: "prata", nome: "Palavra do Ferreiro", descricao: "Faça a missão do ferreiro antes do portão", conquistado: false, perdivel: true, como: "Fale com Brann na forja (capítulo 3), pegue os 3 lingotes na mina a leste e entregue a espada antes de abrir o portão norte." },
      { id: 5, nivel: "ouro", nome: "Sem Volta", descricao: "Escolha o destino de Halvar", conquistado: false, perdivel: true, como: "No fim do capítulo 6, escolha poupar Halvar. Faça um save manual antes: a outra escolha não dá o troféu." },
    ],
  },
  {
    numero: 2, titulo: "Missões secundárias", nivel: "prata", feitos: 5, total: 9, horas: "10–12 h", onde: "Vilarejos do vale",
    descricao: "Com a história terminada, volte aos vilarejos. Todos os pedidos continuam disponíveis depois do final.",
    trofeus: [
      { id: 6, nivel: "prata", nome: "Amigo do Vilarejo", descricao: "Ajude 10 moradores", conquistado: false, progresso: "7/10", como: "Os pedidos ficam no quadro de cada vilarejo. Os 3 que faltam estão em Pedra Alta, depois do capítulo 5." },
      { id: 7, nivel: "prata", nome: "Caçador de Lendas", descricao: "Derrote as 3 feras lendárias", conquistado: false, progresso: "1/3", como: "As feras aparecem à noite no lago, na floresta e nas ruínas. Leve resistência a gelo para a do lago." },
    ],
  },
  {
    numero: 3, titulo: "Colecionáveis", nivel: "ouro", feitos: 7, total: 10, horas: "6–8 h", onde: "Mundo aberto",
    descricao: "Mapa liberado? Hora de pegar o que ficou para trás. O guia marca cada item no mapa.",
    trofeus: [
      { id: 8, nivel: "prata", nome: "Colecionador do Gelo", descricao: "Encontre os 24 cristais", conquistado: false, progresso: "22/24", como: "Compre o Mapa do Cartógrafo para marcar os cristais. Os 2 últimos costumam ser os da caverna atrás da cachoeira." },
      { id: 9, nivel: "bronze", nome: "Bestiário", descricao: "Registre 40 criaturas", conquistado: false, progresso: "31/40", como: "Use a luneta em cada criatura. As noturnas só aparecem depois das 20 h no relógio do jogo." },
    ],
  },
  {
    numero: 4, titulo: "Limpeza e troféus diversos", nivel: "ouro", feitos: 9, total: 11, horas: "3 h", onde: "Qualquer momento",
    descricao: "Troféus de uma tarefa só. Muitos saem naturalmente enquanto você joga.",
    trofeus: [
      { id: 10, nivel: "bronze", nome: "Lâmina Afiada", descricao: "Melhore uma arma ao máximo", conquistado: true, como: "Leve qualquer arma ao nível 5 na forja." },
      { id: 11, nivel: "prata", nome: "Mestre Ferreiro", descricao: "Forje uma arma lendária", conquistado: false, como: "Precisa de 3 escamas de fera lendária: guarde as que caírem na etapa 2." },
    ],
  },
  {
    numero: 5, titulo: "Platina", nivel: "platina", feitos: 0, total: 1, horas: "—", onde: "Automático",
    descricao: "Tudo feito? A platina aparece sozinha. Hora de comemorar.",
    trofeus: [{ id: 0, nivel: "platina", nome: "Senhor do Norte", descricao: "Conquiste todos os troféus", conquistado: false, como: "Aparece sozinha quando os outros estiverem feitos." }],
  },
];

export const perfilExemplo = {
  nome: "André Freitas",
  onlineId: "[seu ID]",
  bio: "Caçador de platinas. Prefiro RPG e terror, e nunca deixo perdível para trás.",
  platinas: 3,
  jogos: 5,
  horas: 1240,
  estante: [] as { nome: string; data: string; nova?: boolean; cor: string }[],
  conquistas: [
    { titulo: "Primeira platina", detalhe: "Desbloqueada em jul. 2026", feito: true },
    { titulo: "10 platinas", detalhe: "3 de 10", feito: false, progresso: 0.3 },
  ],
  horasPorJogo: [
    { nome: "Lâmina do Norte II", horas: 61, platinado: true },
    { nome: "Lâmina do Norte", horas: 52, platinado: false },
    { nome: "Cidade Submersa", horas: 41, platinado: true },
    { nome: "Maré Alta", horas: 34, platinado: true },
    { nome: "Órbita 7", horas: 12, platinado: false },
  ],
};
