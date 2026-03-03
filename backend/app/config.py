from functools import lru_cache

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    google_api_key: str
    model_name: str = "gemini-2.0-flash"
    max_content_length: int = 100_000
    max_output_tokens: int = 4096
    cors_origins: list[str] = ["*"]

    model_config = {"env_file": ".env"}


@lru_cache
def get_settings() -> Settings:
    return Settings()
