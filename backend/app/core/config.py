"""应用配置：从环境变量 / .env 读取。"""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # 数据库
    DATABASE_URL: str = "mysql+pymysql://root:root@127.0.0.1:3306/company_saas?charset=utf8mb4"

    # JWT
    SECRET_KEY: str = "dev-secret-change-me-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    # 默认管理员
    ADMIN_PHONE: str = "13800000000"
    ADMIN_PASSWORD: str = "admin123"
    ADMIN_WECHAT: str = "admin"

    # 验证码（MVP 固定值）
    MOCK_SMS_CODE: str = "123456"


settings = Settings()
