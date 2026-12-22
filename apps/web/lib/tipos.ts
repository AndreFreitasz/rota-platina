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
  atualizado_em?: string | null;
  titulo_id?: string | null;
  capa?: string | null;
  horas?: number | null;
  fundo?: string | null;
  tema?: Tema | null;
  cor_base?: string | null;
  cor_destaque?: string | null;
}

export type Tema = "padrao" | "terror" | "fantasia" | "acao" | "esporte" | "ludico" | "retro" | "narrativa";

export interface MetaJogo {
  jogo_id?: string | null;
  titulo_id?: string | null;
  nome: string;
  plataforma?: string | null;
  capa?: string | null;
  fundo?: string | null;
  logo?: string | null;
  cor_base: string;
  cor_destaque: string;
  tema: Tema;
  generos: string[];
}

export interface ResultadoBusca {
  titulo_id: string;
  nome: string;
  capa?: string | null;
  plataformas: string[];
  plataforma: string;
  na_biblioteca: boolean;
}

export interface JogoDetalhe {
  jogo: Jogo;
  meta: MetaJogo;
  trofeus: Trofeu[];
  na_biblioteca: boolean;
}

export interface Platina {
  jogo_id: string;
  nome: string;
  data?: string | null;
  horas?: number | null;
  trofeus: number;
  meta: MetaJogo;
}

export interface QuaseLa {
  jogo_id: string;
  nome: string;
  capa?: string | null;
  progresso: number;
  faltam: number;
}

export interface Resumo {
  xp: number;
  nivel: number;
  faixa: string;
  xp_nivel: number;
  xp_proximo: number;
  platinas: number;
  jogos: number;
  trofeus: number;
  horas?: number | null;
  quase_la: QuaseLa[];
  proxima_conquista?: { titulo: string; meta: number; atual: number } | null;
}

export interface OpcaoImagem {
  url: string;
  rotulo: string;
}

export interface OpcoesPerfil {
  avatares: OpcaoImagem[];
  fundos: OpcaoImagem[];
  completo: boolean;
}

export interface Trofeu {
  id: number;
  nome: string;
  descricao: string;
  nivel: Nivel;
  conquistado: boolean;
  progresso?: string | null;
  perdivel?: boolean;
  icone?: string | null;
  raridade?: number | null;
  conquistado_em?: string | null;
  // Do roteiro da IA: como conquistar, em passos curtos e escritos do zero.
  como?: string | null;
}

// Links que a IA achou na busca da web (a API só deixa passar o que veio da busca de verdade).
export interface Fonte {
  titulo: string;
  url: string;
}

export interface Video {
  titulo: string;
  url: string;
  youtube_id: string;
}

export interface RespostaEspecialista {
  resposta: string;
  passos: string[];
  onde?: string | null;
  tempo?: string | null;
  perdiveis: string[];
  fontes: Fonte[];
  videos: Video[];
}

export interface ProximoPasso {
  titulo: string;
  detalhe: string;
  pontos_de_atencao: string[];
  pergunta?: string | null;
  trofeus_relacionados?: number[];
  trofeu_id?: number | null; // o troféu que este passo busca
}

export interface EtapaRoteiro {
  numero: number;
  titulo: string;
  descricao: string;
  nivel: Nivel;
  feitos: number;
  total: number;
  trofeus: Trofeu[];
  horas?: string | null; // ex.: "8–10 h"
  onde?: string | null; // ex.: "Capítulos 3 a 5, região do porto"
}

export interface ResumoRoteiro {
  dificuldade: number;
  tempo: string;
  jogadas: number;
  perdiveis: number;
  online: boolean;
  dicas?: string[];
}

export interface RoteiroCompleto {
  resumo: ResumoRoteiro;
  etapas: EtapaRoteiro[];
  fontes: Fonte[];
  videos: Video[];
}

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  psn_online_id: string | null;
  plano: "gratis" | "pro";
  avatar_url?: string | null;
  fundo_url?: string | null;
  bio?: string | null;
}

export interface SessaoCriada {
  token: string;
  expira_em: string;
  usuario: Usuario;
}
