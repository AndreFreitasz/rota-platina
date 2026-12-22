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


class PedidoRoteiro(BaseModel):
    jogo_id: JogoId
    plataforma: Plataforma = "PS5"


class ResumoRoteiro(BaseModel):
    dificuldade: int | None = Field(default=None, ge=1, le=10)
    tempo_estimado: str | None = None
    jogadas: int | None = None
    perdiveis: int = 0
    online: bool = False


class Etapa(BaseModel):
    numero: int
    titulo: str
    descricao: str
    trofeus: list[int] = Field(default_factory=list, description="IDs dos troféus desta etapa.")


class Roteiro(BaseModel):
    tipo: Literal["completo", "geral"] = Field(
        description="'completo' para guias curados; 'geral' quando a IA monta a partir da lista de troféus."
    )
    resumo: ResumoRoteiro
    etapas: list[Etapa]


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
