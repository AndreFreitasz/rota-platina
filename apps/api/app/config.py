from functools import lru_cache

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuração lida do ambiente (ou do arquivo .env). Nunca coloque segredos no código."""

    model_config = SettingsConfigDict(env_file=".env", env_prefix="RP_", extra="ignore")

    # Cookie NPSSO de uma conta PSN dedicada ao app (nunca a conta pessoal).
    # Sem ele, a API roda em modo demonstração com dados fictícios.
    psn_npsso: SecretStr | None = None

    # Chave da API da Anthropic. Sem ela, o Especialista responde em modo demonstração.
    anthropic_api_key: SecretStr | None = None
    claude_model: str = "claude-sonnet-5-5"

    # Origens que podem chamar a API pelo navegador. "app://rota-platina" é o app de PC.
    cors_origins: list[str] = Field(
        default_factory=lambda: ["http://localhost:3000", "app://rota-platina"]
    )

    # Só ligue quando a API estiver atrás da Cloudflare: aí o IP real vem em CF-Connecting-IP.
    confiar_ip_cloudflare: bool = False

    # Banco: SQLite no desenvolvimento; em produção, a URL do Postgres
    # (ex.: postgresql+psycopg://usuario:senha@host/banco).
    database_url: str = "sqlite:///./rota_platina.db"
    sessao_dias: int = 30

    limite_padrao: str = "60/minute"
    limite_entrar: str = "5/minute;30/hour"
    limite_cadastro: str = "3/minute;20/hour"
    limite_ia: str = "10/minute"
    limite_roteiro: str = "5/minute"

    # Por quanto tempo guardar respostas da PSN, para não repetir chamadas.
    cache_segundos: int = 600

    @property
    def modo_demo_psn(self) -> bool:
        return self.psn_npsso is None

    @property
    def modo_demo_ia(self) -> bool:
        return self.anthropic_api_key is None


@lru_cache
def get_settings() -> Settings:
    return Settings()
