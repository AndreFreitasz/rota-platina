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
  psn?: NivelPSN | null;
  contagem?: { bronze: number; prata: number; ouro: number; platina: number } | null;
  horas_por_jogo?: HorasJogo[];
  media_conclusao?: number;
  jogos_completos?: number;
  molduras?: Moldura[];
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
  categoria?: Categoria;
  com_bug?: boolean;
}

export type Categoria = "historia" | "secundaria" | "colecionavel" | "grind" | "habilidade" | "online" | "diversos";

export interface SecaoGuia {
  titulo: string;
  texto: string;
}

// Página do guia de um troféu, escrita uma vez por jogo e igual para todos.
export interface GuiaTrofeu {
  id: number;
  resumo: string;
  quando?: string | null;
  tempo?: string | null;
  dificuldade?: number | null;
  texto: string;
  passos: string[];
  listas: { titulo: string; contagem?: string | null; itens: { nome: string; onde?: string | null; nota?: string | null }[] }[];
  dicas: string[];
  avisos: string[];
  relacionados: number[];
  videos: Video[];
  fontes: Fonte[];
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
  trofeus_novos?: string[]; // troféus ganhos na PSN desde o passo anterior (o passo foi refeito por isso)
  guardado?: boolean; // true: é o passo salvo no servidor (os troféus do jogo não mudaram, nada de IA)
}

export interface TurnoConversa {
  pergunta: string;
  resposta: string;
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
  saber?: SecaoGuia[];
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
  moldura?: string | null; // id de uma Moldura desbloqueada (borda da foto)
  vitrine?: string[]; // até 3 jogo_id de platinas em destaque
}

export interface NivelPSN {
  nivel: number;
  progresso: number; // % até o próximo nível da PSN
  tier: number; // faixa de 1 a 10 (cor do ícone no console)
  trofeus: { bronze: number; prata: number; ouro: number; platina: number };
}

export interface HorasJogo {
  jogo_id: string;
  nome: string;
  horas: number;
  capa?: string | null;
  platinado: boolean;
  progresso: number;
}

export interface Moldura {
  id: string; // pedra, bronze, prata, ouro, platina, diamante, lenda
  nome: string;
  requisito: string;
  desbloqueada: boolean;
}

export interface SessaoCriada {
  token: string;
  expira_em: string;
  usuario: Usuario;
}
