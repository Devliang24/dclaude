from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path


class Settings:
    def __init__(self) -> None:
        self.project_root = Path(__file__).resolve().parents[2]
        self.data_dir = Path(os.getenv("DCLAUDE_DATA_DIR", self.project_root / "data"))
        default_db = self.data_dir / "app.db"
        self.database_url = os.getenv("DCLAUDE_DATABASE_URL", f"sqlite:///{default_db}")
        self.api_prefix = "/api"
        self.app_name = "DClaude API Testing Platform"
        self.cors_origins = [
            origin.strip()
            for origin in os.getenv("DCLAUDE_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
            if origin.strip()
        ]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
