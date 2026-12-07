from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    database_url: str
    redis_url: str = "redis://redis:6379/0"
    jwt_secret: str
    jwt_expire_hours: int = 24
    upload_dir: str = "/app/uploads"
    max_file_size_mb: int = 20
    frontend_url: str = "http://localhost:3000"
    anthropic_api_key: str = ""
    cookie_secure: bool = False

    # First teacher, created at startup when the DB has no teacher yet.
    init_teacher_username: str = ""
    init_teacher_password: str = ""
    init_teacher_name: str = "指导老师"

    # LLM provider (OpenAI-compatible). Switch models by changing these 3 vars only.
    # Defaults target Google Gemini's OpenAI-compatible endpoint.
    llm_base_url: str = "https://generativelanguage.googleapis.com/v1beta/openai/"
    llm_api_key: str = ""
    llm_model: str = "gemini-2.0-flash"

    class Config:
        env_file = ".env"

settings = Settings()
