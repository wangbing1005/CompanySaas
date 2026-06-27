"""MVP 简化身份识别：通过请求头 X-User-Id 识别当前用户，无 token。"""
from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models import User, UserRole, UserStatus


def get_current_user(
    x_user_id: int | None = Header(default=None, alias="X-User-Id"),
    db: Session = Depends(get_db),
) -> User:
    if x_user_id is None:
        raise HTTPException(status_code=401, detail="未登录")
    user = db.get(User, x_user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="用户不存在")
    if user.status == UserStatus.DISABLED:
        raise HTTPException(status_code=403, detail="账号已被禁用")
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="需要管理员权限")
    return user
