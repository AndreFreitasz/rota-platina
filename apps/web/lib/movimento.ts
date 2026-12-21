// Tokens de movimento da Rota Platina. A skill .claude/skills/rota-animacoes explica quando usar cada um.
export const duracao = {
  micro: 0.18, // toques, hover, troca de estado
  transicao: 0.32, // painéis, abas, cards entrando
  rota: 0.64, // progresso correndo pela rota
  platina: 1.2, // o momento da platina
} as const;

export const curva = {
  saida: [0.2, 0.8, 0.2, 1] as const, // padrão: começa rápido, pousa suave
  enfase: [0.2, 1.2, 0.3, 1] as const, // pequeno passo além do alvo, para celebrar
};

export const mola = { type: "spring", stiffness: 420, damping: 36 } as const;
export const molaPlatina = { type: "spring", stiffness: 260, damping: 16 } as const;

// Atraso entre itens de uma lista que entra em sequência.
export const escalonamento = 0.06;
