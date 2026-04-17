# backend/app/config.py
from pydantic_settings import BaseSettings
from pathlib import Path

class Settings(BaseSettings):
    PROJECT_NAME: str = "zamer"
    # 🔑 Абсолютный путь к папке загрузок
    UPLOAD_DIR: str = str((Path(__file__).parent.parent / "uploads").resolve())
    MAX_FILE_SIZE_MB: int = 50
    CLEANUP_INTERVAL_HOURS: int = 1
    FILE_TTL_HOURS: int = 24
    A4_WIDTH_MM: float = 210.0
    A4_HEIGHT_MM: float = 297.0
    MARGIN_MM: float = 10.0

    class Config:
        env_file = ".env"

settings = Settings()
# 🔍 Лог при импорте конфига
print(f"[Config] UPLOAD_DIR: {settings.UPLOAD_DIR}")