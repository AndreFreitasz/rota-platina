from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

Nivel = Literal["bronze", "prata", "ouro", "platina"]

# ID online da PSN: 3 a 16 caracteres, letras, números, hífen e sublinhado.
OnlineId = Annotated[str, StringConstraints(pattern=r"^[A-Za-z][A-Za-z0-9_-]{2,15}$")]
JogoId = Annotated[str, StringConstraints(pattern=r"^NPWR\d{5}_\d{2}$")]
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
    online_id: OnlineId
    jogo_id: JogoId
    plataforma: Plataforma = "PS5"
    capitulo: Annotated[str, StringConstraints(max_length=80)] | None = None
    pergunta: Annotated[str, StringConstraints(max_length=500)] | None = None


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
    online_id: OnlineId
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
