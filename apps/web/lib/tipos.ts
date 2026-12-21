export type Nivel = "bronze" | "prata" | "ouro" | "platina";

export interface Contagem {
  bronze: number;
  prata: number;
  ouro: number;
  platina: number;
}

export interface Jogo {
  id: string;
  nome: string;
  icone?: string | null;
  plataforma?: string | null;
  progresso: number;
  conquistados: Contagem;
  total: Contagem;
  guia_completo?: boolean;
}

export interface Trofeu {
  id: number;
  nome: string;
  descricao: string;
  nivel: Nivel;
  conquistado: boolean;
  progresso?: string | null;
  perdivel?: boolean;
}

export interface ProximoPasso {
  titulo: string;
  detalhe: string;
  pontos_de_atencao: string[];
  pergunta?: string | null;
}

export interface EtapaRoteiro {
  numero: number;
  titulo: string;
  descricao: string;
  nivel: Nivel;
  feitos: number;
  total: number;
  trofeus: Trofeu[];
}

export interface ResumoRoteiro {
  dificuldade: number;
  tempo: string;
  jogadas: number;
  perdiveis: number;
  online: boolean;
}
