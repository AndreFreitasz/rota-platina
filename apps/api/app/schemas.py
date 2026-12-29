from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, EmailStr, Field, StringConstraints

Nivel = Literal["bronze", "prata", "ouro", "platina"]

# ID online da PSN: 3 a 16 caracteres, letras, números, hífen e sublinhado.
OnlineId = Annotated[str, StringConstraints(pattern=r"^[A-Za-z][A-Za-z0-9_-]{2,15}$")]
JogoId = Annotated[str, StringConstraints(pattern=r"^NPWR\d{5}_\d{2}$")]
TituloId = Annotated[str, StringConstraints(pattern=r"^[A-Z]{4}\d{5}$")]
Tema = Literal["padrao", "terror", "fantasia", "acao", "esporte", "ludico", "retro", "narrativa"]
Plataforma = Literal["PS5", "PS4", "PS3", "PSVITA", "PSPC"]


class ContagemTrofeus(BaseModel):
    bronze: int = 0
    prata: int = 0
    ouro: int = 0
    platina: int = 0


class Jogo(BaseModel):
    id: str
    nome: str
    icone: str | None = None
    plataforma: Plataforma | None = None
    progresso: int = 0
    conquistados: ContagemTrofeus
    total: ContagemTrofeus
    atualizado_em: datetime | None = None
    guia_completo: bool = False
    # Metadados: capa e horas vêm da lista de jogados da PSN; tema e fundo, da tabela de metadados.
    titulo_id: str | None = None
    capa: str | None = None
    horas: float | None = None
    fundo: str | None = None
    tema: Tema | None = None
    cor_base: str | None = None
    cor_destaque: str | None = None


class Trofeu(BaseModel):
    id: int
    nome: str
    descricao: str
    nivel: Nivel
    conquistado: bool = False
    conquistado_em: datetime | None = None
    raridade: float | None = None
    progresso: str | None = None
    oculto: bool = False
    icone: str | None = None


class PedidoProximoPasso(BaseModel):
    jogo_id: JogoId
    plataforma: Plataforma = "PS5"
    capitulo: Annotated[str, StringConstraints(max_length=80)] | None = None
    pergunta: Annotated[str, StringConstraints(max_length=500)] | None = None
    # Passos que o jogador marcou como feitos neste jogo, para a IA não repetir.
    feitos: list[Annotated[str, StringConstraints(max_length=120)]] = Field(default_factory=list, max_length=8)
    # True em "Marcar como feito": pede um passo novo mesmo sem troféu novo na PSN.
    novo: bool = False


class ProximoPasso(BaseModel):
    titulo: str = Field(description="O próximo passo, em uma frase curta e direta.")
    detalhe: str = Field(description="Como fazer, em até 3 frases.")
    pontos_de_atencao: list[str] = Field(
        default_factory=list, description="Perdíveis e escolhas sem volta próximas."
    )
    pergunta: str | None = Field(
        default=None, description="Uma pergunta ao jogador quando faltar contexto, como o capítulo."
    )
    trofeus_relacionados: list[int] = Field(default_factory=list)
    trofeu_id: int | None = Field(
        default=None, description="ID (da lista) do troféu que este passo busca; null se não for um troféu específico."
    )
    # Preenchidos pela API (a IA não mexe): troféus ganhos desde o passo anterior e se veio guardado.
    trofeus_novos: list[str] = Field(default_factory=list, description="Deixe vazio.")
    guardado: bool = Field(default=False, description="Deixe false.")


class PedidoRoteiro(BaseModel):
    jogo_id: JogoId
    plataforma: Plataforma = "PS5"


class Fonte(BaseModel):
    titulo: str = Field(description="Nome da página ou do site.")
    url: str = Field(description="Endereço exato de uma página que apareceu na pesquisa.")


class VideoIA(BaseModel):
    titulo: str = Field(description="Título do vídeo.")
    url: str = Field(description="Endereço exato do vídeo no YouTube que apareceu na pesquisa.")


class Video(BaseModel):
    titulo: str
    url: str
    youtube_id: str


# Tipos de troféu, para filtrar o guia (como as etiquetas dos guias de comunidade).
Categoria = Literal["historia", "secundaria", "colecionavel", "grind", "habilidade", "online", "diversos"]


class SecaoGuia(BaseModel):
    titulo: str = Field(description="Título curto da seção, em português.")
    texto: str = Field(description="Texto da seção em 1 a 3 parágrafos separados por linha em branco.")


class ResumoRoteiro(BaseModel):
    dificuldade: int | None = Field(default=None, ge=1, le=10, description="Dificuldade da platina de 1 a 10.")
    tempo_estimado: str | None = Field(default=None, description="Tempo total até a platina, ex.: '40–50 h'.")
    jogadas: int | None = Field(default=None, description="Quantas jogadas a platina exige.")
    perdiveis: int = Field(default=0, description="Quantos troféus são perdíveis.")
    online: bool = Field(default=False, description="Se algum troféu exige online.")
    dicas: list[str] = Field(
        default_factory=list, description="3 a 6 dicas gerais e concretas para a platina (ordem, saves, dificuldade)."
    )


class TrofeuNaEtapa(BaseModel):
    id: int = Field(description="ID do troféu, da lista enviada.")
    como: str = Field(
        description="O que fazer para conquistar: onde ir, o que fazer, requisitos e cuidados, em 1 a 4 frases suas."
    )
    perdivel: bool = Field(default=False, description="True se dá para perder o troféu e ter de jogar de novo.")
    categoria: Categoria = Field(default="diversos", description="Tipo principal do troféu.")
    com_bug: bool = Field(default=False, description="True só se a comunidade relata bug que trava este troféu.")


class Etapa(BaseModel):
    numero: int
    titulo: str
    descricao: str = Field(description="Objetivo da etapa, ordem sugerida e o que deixar para depois, em 1 a 3 parágrafos separados por linha em branco.")
    horas: str | None = Field(default=None, description="Tempo estimado da etapa, ex.: '8–10 h'.")
    onde: str | None = Field(default=None, description="Onde no jogo: capítulos, regiões ou modo.")
    trofeus: list[TrofeuNaEtapa] = Field(default_factory=list, description="Troféus desta etapa, em ordem.")


class RoteiroIA(BaseModel):
    """O que a IA preenche. Fontes e vídeos passam por um filtro antes de virar o Roteiro."""

    tipo: Literal["completo", "geral"] = Field(description="Use 'geral'.")
    resumo: ResumoRoteiro
    saber: list[SecaoGuia] = Field(
        default_factory=list,
        description="3 a 6 seções do que saber antes de começar: perdíveis, quanto tempo leva cada parte, colecionáveis, o que carrega entre jogadas, dificuldade, bugs.",
    )
    etapas: list[Etapa]
    fontes: list[Fonte] = Field(default_factory=list, description="Até 5 páginas da pesquisa usadas no roteiro.")
    videos: list[VideoIA] = Field(default_factory=list, description="Até 3 vídeos do YouTube da pesquisa (guia ou platina).")


class Roteiro(BaseModel):
    tipo: Literal["completo", "geral"] = Field(
        description="'completo' para guias curados; 'geral' quando a IA monta a partir da lista de troféus."
    )
    resumo: ResumoRoteiro
    saber: list[SecaoGuia] = Field(default_factory=list)
    etapas: list[Etapa]
    fontes: list[Fonte] = Field(default_factory=list)
    videos: list[Video] = Field(default_factory=list)
    pesquisado: bool = False  # montado com pesquisa na web (sem ela, vale só 1 dia)


class ItemGuia(BaseModel):
    nome: str = Field(description="Nome do item, missão, desafio, inimigo ou local.")
    onde: str | None = Field(default=None, description="Onde fica, com ponto de referência.")
    nota: str | None = Field(default=None, description="O que fazer ou cuidado, numa frase.")


class ListaGuia(BaseModel):
    titulo: str = Field(description="Ex.: 'Flamingos do porto' ou 'Missões da linha, em ordem'.")
    contagem: str | None = Field(default=None, description="Quantos precisa do total, ex.: '30 de 40'.")
    itens: list[ItemGuia] = Field(default_factory=list, description="Até 40 itens, em ordem de rota.")


class GuiaTrofeuBase(BaseModel):
    id: int = Field(description="ID do troféu, da lista enviada.")
    resumo: str = Field(description="O que o troféu pede de verdade, em 1 ou 2 frases.")
    quando: str | None = Field(default=None, description="Em que momento do jogo dá para fazer.")
    tempo: str | None = Field(default=None, description="Tempo só deste troféu, ex.: '40 min'.")
    dificuldade: int | None = Field(default=None, ge=1, le=10)
    texto: str = Field(description="Explicação completa: como funciona, melhor estratégia, erros comuns. 1 a 5 parágrafos separados por linha em branco.")
    passos: list[str] = Field(default_factory=list, description="Passo a passo concreto, até 12 passos.")
    listas: list[ListaGuia] = Field(default_factory=list, description="Colecionáveis, missões, desafios ou requisitos, até 4 listas.")
    dicas: list[str] = Field(default_factory=list, description="Até 5 dicas que poupam tempo.")
    avisos: list[str] = Field(default_factory=list, description="Perdível, ponto sem volta ou bug conhecido. Vazio se não houver.")
    relacionados: list[int] = Field(default_factory=list, description="IDs de troféus para fazer junto.")


class GuiaTrofeuIA(GuiaTrofeuBase):
    videos: list[VideoIA] = Field(default_factory=list, description="Até 3 vídeos do YouTube da pesquisa, primeiro os em português do Brasil.")


class GuiasTrofeusIA(BaseModel):
    guias: list[GuiaTrofeuIA]
    fontes: list[Fonte] = Field(default_factory=list, description="Até 5 páginas da pesquisa, primeiro as em português.")


class GuiaTrofeu(GuiaTrofeuBase):
    videos: list[Video] = Field(default_factory=list)
    fontes: list[Fonte] = Field(default_factory=list)
    pesquisado: bool = False


class PedidoGuiaTrofeu(BaseModel):
    jogo_id: JogoId
    trofeu_id: int = Field(ge=0, le=2000)


class TurnoConversa(BaseModel):
    pergunta: Annotated[str, StringConstraints(max_length=1000)]
    resposta: Annotated[str, StringConstraints(max_length=2000)]


class PedidoPergunta(BaseModel):
    jogo_id: JogoId
    # Últimas perguntas e respostas desta conversa, para a IA entender continuações ("e depois?").
    conversa: list[TurnoConversa] = Field(default_factory=list, max_length=4)
    pergunta: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=1000)]
    capitulo: Annotated[str, StringConstraints(max_length=80)] | None = None


class RespostaIA(BaseModel):
    resposta: str = Field(
        description="Resposta detalhada e específica, em 2 a 5 parágrafos curtos separados por uma linha em branco."
    )
    passos: list[str] = Field(
        default_factory=list, description="Passo a passo concreto, em ordem: missão, NPC, local, o que fazer."
    )
    onde: str | None = Field(default=None, description="Onde ir no jogo (capítulo, região, ponto de partida).")
    tempo: str | None = Field(default=None, description="Quanto tempo leva, ex.: 'cerca de 2 h'.")
    perdiveis: list[str] = Field(default_factory=list, description="Só perdíveis ou escolhas sem volta reais.")
    fontes: list[Fonte] = Field(default_factory=list, description="Até 5 páginas da pesquisa usadas.")
    videos: list[VideoIA] = Field(default_factory=list, description="Até 3 vídeos do YouTube da pesquisa.")


class RespostaEspecialista(BaseModel):
    resposta: str
    passos: list[str] = Field(default_factory=list)
    onde: str | None = None
    tempo: str | None = None
    perdiveis: list[str] = Field(default_factory=list)
    fontes: list[Fonte] = Field(default_factory=list)
    videos: list[Video] = Field(default_factory=list)


# ---------- Contas ----------

Nome = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
Senha = Annotated[str, StringConstraints(min_length=8, max_length=128)]


class PedidoCadastro(BaseModel):
    nome: Nome
    email: EmailStr
    senha: Senha


class PedidoEntrar(BaseModel):
    email: EmailStr
    # Sem mínimo aqui: quem entra com senha curta recebe o mesmo "e-mail ou senha incorretos".
    senha: Annotated[str, StringConstraints(min_length=1, max_length=128)]


class PedidoConectarPSN(BaseModel):
    online_id: OnlineId


class PedidoExcluirConta(BaseModel):
    senha: Annotated[str, StringConstraints(min_length=1, max_length=128)]


class Usuario(BaseModel):
    id: int
    nome: str
    email: str
    psn_online_id: str | None = None
    plano: Literal["gratis", "pro"] = "gratis"
    avatar_url: str | None = None
    fundo_url: str | None = None
    bio: str | None = None
    moldura: str | None = None
    vitrine: list[str] = Field(default_factory=list)


class SessaoCriada(BaseModel):
    token: str
    expira_em: datetime
    usuario: Usuario


# ---------- Metadados, busca e perfil ----------


class MetaJogo(BaseModel):
    jogo_id: str | None = None
    titulo_id: str | None = None
    nome: str
    plataforma: str | None = None
    capa: str | None = None
    fundo: str | None = None
    logo: str | None = None
    cor_base: str = "#141824"
    cor_destaque: str = "#8ec2ff"
    tema: Tema = "padrao"
    generos: list[str] = Field(default_factory=list)


class ResultadoBusca(BaseModel):
    titulo_id: str
    nome: str
    capa: str | None = None
    plataformas: list[str] = Field(default_factory=list)
    plataforma: str = "PS5"
    na_biblioteca: bool = False


class JogoDetalhe(BaseModel):
    jogo: Jogo
    meta: MetaJogo
    trofeus: list[Trofeu]
    na_biblioteca: bool


class Platina(BaseModel):
    jogo_id: str
    nome: str
    data: datetime | None = None
    horas: float | None = None
    trofeus: int = 0
    meta: MetaJogo


class Platinas(BaseModel):
    platinas: list[Platina]
    completo: bool


class QuaseLa(BaseModel):
    jogo_id: str
    nome: str
    capa: str | None = None
    progresso: int
    faltam: int


class NivelPSN(BaseModel):
    """Nível de troféus da própria PSN (o que aparece no console)."""

    nivel: int
    progresso: int = 0  # % até o próximo nível
    tier: int = 1  # faixa de 1 a 10 (cor do ícone de nível no console)
    trofeus: ContagemTrofeus


class HorasJogo(BaseModel):
    jogo_id: str
    nome: str
    horas: float
    capa: str | None = None
    platinado: bool = False
    progresso: int = 0


class Moldura(BaseModel):
    id: str
    nome: str
    requisito: str
    desbloqueada: bool


class Resumo(BaseModel):
    xp: int
    nivel: int
    faixa: str
    xp_nivel: int
    xp_proximo: int
    platinas: int
    jogos: int
    trofeus: int
    horas: float | None = None
    quase_la: list[QuaseLa]
    proxima_conquista: dict | None = None
    psn: NivelPSN | None = None
    contagem: ContagemTrofeus | None = None  # troféus conquistados por nível, somando todos os jogos
    horas_por_jogo: list[HorasJogo] = Field(default_factory=list)  # os 10 mais jogados
    media_conclusao: int = 0  # % média de conclusão dos jogos
    jogos_completos: int = 0  # jogos com 100%
    molduras: list[Moldura] = Field(default_factory=list)


class OpcaoImagem(BaseModel):
    url: str
    rotulo: str


class OpcoesPerfil(BaseModel):
    avatares: list[OpcaoImagem]
    fundos: list[OpcaoImagem]
    completo: bool


class PedidoPerfil(BaseModel):
    avatar_url: Annotated[str, StringConstraints(max_length=500)] | None = None
    fundo_url: Annotated[str, StringConstraints(max_length=500)] | None = None
    bio: Annotated[str, StringConstraints(strip_whitespace=True, max_length=160)] | None = None
    moldura: Annotated[str, StringConstraints(max_length=30)] | None = None
    vitrine: list[JogoId] | None = Field(default=None, max_length=3)
