from functools import lru_cache
from typing import Annotated, Literal

from pydantic import AliasChoices, Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    """Configuração lida do ambiente (ou do arquivo .env). Nunca coloque segredos no código."""

    model_config = SettingsConfigDict(env_file=".env", env_prefix="RP_", extra="ignore", env_ignore_empty=True)

    # Cookie NPSSO da conta PSN que o servidor usa para ler troféus públicos.
    # Sem ele, a API roda em modo demonstração com dados fictícios.
    psn_npsso: SecretStr | None = None

    # IA do Especialista. "auto" usa a OpenAI se houver chave dela, senão a Anthropic, senão a demonstração.
    ia_provedor: Literal["auto", "openai", "anthropic"] = "auto"
    openai_api_key: SecretStr | None = None
    openai_modelo: str = "gpt-5.6-luna"
    # Esforço de raciocínio na API Responses ("none", "low", "medium"). "low": respostas mais pensadas
    # sem demorar demais (a pesquisa na web já leva tempo).
    openai_raciocinio: str = "low"
    anthropic_api_key: SecretStr | None = None
    claude_model: str = "claude-sonnet-5-5"

    # Origens que podem chamar a API pelo navegador: o site publicado, o app de PC e o desenvolvimento local.
    cors_origins: list[str] = Field(
        default_factory=lambda: ["https://rota-platina.vercel.app", "app://rota-platina", "http://localhost:3000"]
    )

    # De onde vem o IP real do visitante. Ligue só o que corresponde a onde a API está publicada:
    # atrás da Cloudflare (CF-Connecting-IP) ou na Vercel (X-Real-IP, que a Vercel reescreve).
    confiar_ip_cloudflare: bool = False
    confiar_ip_vercel: bool = False

    # Banco: SQLite no desenvolvimento; em produção, a URL do Postgres.
    # Também aceita DATABASE_URL, que a integração da Neon na Vercel cria sozinha.
    database_url: str = Field(
        default="sqlite:///./rota_platina.db",
        validation_alias=AliasChoices("RP_DATABASE_URL", "DATABASE_URL"),
    )
    sessao_dias: int = 30

    # Cadastro fechado: só estes e-mails podem criar conta. Vazio = cadastro aberto.
    # Na variável de ambiente, separe por vírgula: RP_CADASTRO_EMAILS=voce@exemplo.com,amigo@exemplo.com
    cadastro_emails: Annotated[list[str], NoDecode] = Field(default_factory=list)

    # Quem pode usar a IA (e gastar a chave). Vazio = os mesmos e-mails do cadastro fechado.
    # Se os dois estiverem vazios, qualquer conta usa. Assim, abrir o cadastro não abre a IA sem querer.
    ia_emails: Annotated[list[str], NoDecode] = Field(default_factory=list)
    # Onde a IA pode pesquisar: sites de troféus, guias, wikis, Reddit e YouTube (menos link ruim e menos
    # injeção de prompt vinda de páginas aleatórias). Vazio = qualquer site.
    ia_dominios: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: [
            "mypst.com.br", "meups.com.br", "psxbrasil.com.br", "techtudo.com.br", "criticalhits.com.br", "eurogamer.pt",
            "gtabase.com", "gamesradar.com", "eurogamer.net", "gamerant.com", "thegamer.com", "game8.co", "polygon.com",
            "pushsquare.com", "neoseeker.com", "vg247.com", "rockpapershotgun.com",
            "psnprofiles.com", "powerpyx.com", "playstationtrophies.org", "truetrophies.com", "exophase.com",
            "fextralife.com", "fandom.com", "gamefaqs.gamespot.com", "ign.com", "reddit.com", "youtube.com", "youtu.be",
        ]
    )
    # Roteiros novos (com pesquisa) por conta e por dia: o roteiro salvo de outro jogador não conta.
    limite_roteiros_novos_por_dia: int = 5
    # Páginas de troféu novas: cada pedido pesquisa e escreve até TROFEUS_POR_PEDIDO páginas de uma vez.
    limite_guias_por_dia: int = 30

    limite_padrao: str = "60/minute"
    limite_entrar: str = "5/minute;30/hour"
    limite_cadastro: str = "3/minute;20/hour"
    limite_ia: str = "10/minute"
    limite_roteiro: str = "5/minute"
    # Perguntas à IA por conta por dia (próximo passo + roteiro). Protege a fatura da IA.
    limite_ia_por_dia: int = 40
    # Perguntas com pesquisa na web por dia, por plano. Contas em RP_IA_SEM_LIMITE não têm teto de perguntas
    # (o teto de gasto mensal fica no painel da OpenAI).
    limite_perguntas_gratis: int = 3
    limite_perguntas_pro: int = 30
    ia_sem_limite: Annotated[list[str], NoDecode] = Field(default_factory=list)
    # Bloqueio por conta depois de muitas senhas erradas, valendo entre servidores diferentes.
    login_falhas_maximas: int = 10
    login_bloqueio_minutos: int = 15

    # Por quanto tempo guardar respostas da PSN, para não repetir chamadas.
    cache_segundos: int = 600

    @field_validator("ia_dominios", mode="before")
    @classmethod
    def _lista_de_dominios(cls, valor: object) -> object:
        if isinstance(valor, str):
            return [d.strip().lower() for d in valor.split(",") if d.strip()]
        return valor

    @field_validator("cadastro_emails", "ia_emails", "ia_sem_limite", mode="before")
    @classmethod
    def _lista_de_emails(cls, valor: object) -> object:
        if isinstance(valor, str):
            return [e.strip().lower() for e in valor.split(",") if e.strip()]
        if isinstance(valor, list):
            return [str(e).strip().lower() for e in valor if str(e).strip()]
        return valor

    @field_validator("database_url")
    @classmethod
    def _driver_do_postgres(cls, url: str) -> str:
        # A Neon entrega "postgres://..." ou "postgresql://..."; o SQLAlchemy precisa saber o driver.
        for prefixo in ("postgres://", "postgresql://"):
            if url.startswith(prefixo):
                return "postgresql+psycopg://" + url[len(prefixo):]
        return url

    @property
    def provedor_ia(self) -> Literal["openai", "anthropic", "demo"]:
        if self.ia_provedor == "openai":
            return "openai" if self.openai_api_key else "demo"
        if self.ia_provedor == "anthropic":
            return "anthropic" if self.anthropic_api_key else "demo"
        if self.openai_api_key:
            return "openai"
        if self.anthropic_api_key:
            return "anthropic"
        return "demo"

    @property
    def emails_com_ia(self) -> list[str]:
        return self.ia_emails or self.cadastro_emails

    @property
    def modo_demo_psn(self) -> bool:
        return self.psn_npsso is None

    @property
    def modo_demo_ia(self) -> bool:
        return self.provedor_ia == "demo"


@lru_cache
def get_settings() -> Settings:
    return Settings()
