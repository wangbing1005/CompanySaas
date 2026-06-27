"""种子脚本：创建默认管理员账号（幂等）。

用法： py -m app.seed
"""
from app.core.config import settings
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import User, UserRole, UserStatus


def seed_admin() -> None:
    db = SessionLocal()
    try:
        existing = db.query(User).filter(User.phone == settings.ADMIN_PHONE).first()
        if existing:
            print(f"管理员已存在，跳过：{settings.ADMIN_PHONE}")
            return
        admin = User(
            phone=settings.ADMIN_PHONE,
            wechat=settings.ADMIN_WECHAT,
            password_hash=hash_password(settings.ADMIN_PASSWORD),
            role=UserRole.ADMIN,
            status=UserStatus.ACTIVE,
        )
        db.add(admin)
        db.commit()
        print(f"已创建默认管理员：{settings.ADMIN_PHONE} / 密码见 .env")
    finally:
        db.close()


if __name__ == "__main__":
    seed_admin()
