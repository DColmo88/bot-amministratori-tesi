from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Database
    DATABASE_URL: str

    # Auth
    SECRET_KEY: str
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    # Telnyx — SMS
    TELNYX_API_KEY: str
    TELNYX_SMS_NUMBER: str
    TELNYX_MESSAGING_PROFILE_ID: str

    # Vapi
    VAPI_API_KEY: str  # chiave API per creare/aggiornare assistant via REST
    VAPI_WEBHOOK_SECRET: str  # secret per validare i webhook Vapi (header x-vapi-secret)

    # OpenAI — usato da Vapi per il dialogo E dal backend per classificazione post-chiamata
    OPENAI_API_KEY: str
    OPENAI_MODEL: str = "gpt-4o"

    # URL base del backend (per costruire tool call URL)
    BASE_URL: str

    # Ambiente: "development" o "production"
    ENVIRONMENT: str = "production"

    # CORS: lista origini separate da virgola (es: "https://example.com,http://localhost:5173")
    CORS_ORIGINS: str = ""

    SKIP_VAPI_VALIDATION: bool = False  # solo sviluppo locale

    # Invite link — se impostato, la registrazione richiede ?invite=<questo valore> nel link.
    # Se vuoto, la registrazione è aperta a tutti (⚠️ non sicuro in produzione).
    INVITE_SECRET: str = ""

    # Redis — usato per blacklist JWT (logout)
    REDIS_URL: str = "redis://redis:6379"

    # Se Vapi normalizza i numeri chiamanti con il paese sbagliato (es. +1 invece di +39),
    # impostare qui il codice paese corretto (es. "39" per Italia). Lasciare vuoto per disabilitare.
    VAPI_DEFAULT_COUNTRY_CODE: str = ""

    # Resend — email transazionale (reset password)
    RESEND_API_KEY: str = ""
    RESEND_FROM_EMAIL: str = "noreply@condoadmin.it"

    # URL pubblico del frontend — usato nei link nelle email
    FRONTEND_URL: str = "http://localhost:5173"

    model_config = {
        "env_file": ".env",
        "extra": "ignore"
    }


settings = Settings()
