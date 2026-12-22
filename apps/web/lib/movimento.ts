// Tokens de movimento da Rota Platina. A skill .claude/skills/rota-animacoes explica quando usar cada um.
export const duracao = {
  micro: 0.18, // toques, hover, troca de estado
  transicao: 0.32, // painéis, abas, cards entrando
  rota: 0.64, // progresso correndo pela rota
  platina: 1.2, // o momento da platina
  arte: 0.9, // arte do jogo assentando atrás de um card
  palco: 2.6, // arte do jogo aproximando na celebração
  faisca: 2.4, // uma faísca subindo na celebração
  espera: 2.8, // uma passada da faixa de espera da pesquisa (espelho de --duracao-espera no CSS)
} as const;

export const curva = {
  saida: [0.2, 0.8, 0.2, 1] as const, // padrão: começa rápido, pousa suave
  enfase: [0.2, 1.2, 0.3, 1] as const, // pequeno passo além do alvo, para celebrar
  travessia: [0, 0, 1, 1] as const, // velocidade constante: reflexos que atravessam a arte
};

export const mola = { type: "spring", stiffness: 420, damping: 36 } as const;
export const molaPlatina = { type: "spring", stiffness: 260, damping: 16 } as const;

// Atraso entre itens de uma lista que entra em sequência.
export const escalonamento = 0.06;

// Celebração: atraso entre números e entre faíscas (nunca mais de 3 por segundo).
export const escalonamentoCelebracao = 0.08;
export const escalonamentoFaiscas = 0.35;

// Celebração da platina: quando cada parte entra (s). Espelho da tabela da skill rota-animacoes.
export const sequenciaPlatina = {
  arte: 0,
  diamante: 0.15,
  raios: 0.4,
  reflexo: 0.55,
  titulo: 0.6,
  numeros: 0.9,
  conquista: 1.4,
  acoes: 1.8,
  faiscas: 2.1,
} as const;
