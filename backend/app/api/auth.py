"""认证：注册 / 登录（MVP，无 token，返回用户信息）。"""
import re

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import hash_password, verify_password
from app.models import User, UserRole, UserStatus
from app.schemas.schemas import LoginIn, RegisterIn, UserOut

router = APIRouter(prefix="/api/auth", tags=["认证"])

PHONE_RE = re.compile(r"^1[3-9]\d{9}$")  # 中国大陆手机号


@router.post("/register", response_model=UserOut)
def register(data: RegisterIn, db: Session = Depends(get_db)):
    if not data.phone or not data.password:
        raise HTTPException(status_code=400, detail="手机号、密码均为必填")
    if not PHONE_RE.match(data.phone):
        raise HTTPException(status_code=400, detail="手机号格式不正确")
    if db.query(User).filter(User.phone == data.phone).first():
        raise HTTPException(status_code=400, detail="该手机号已注册")
    user = User(
        phone=data.phone,
        wechat=None,  # 微信号注册不填，下单时再填
        password_hash=hash_password(data.password),
        role=UserRole.CUSTOMER,
        status=UserStatus.ACTIVE,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=UserOut)
def login(data: LoginIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.phone == data.phone).first()
    if user is None:
        raise HTTPException(status_code=400, detail="手机号或密码错误")
    if user.status == UserStatus.DISABLED:
        raise HTTPException(status_code=403, detail="账号已被禁用")

    # 密码登录 或 验证码登录（MVP 固定码）
    if data.password is not None:
        if not verify_password(data.password, user.password_hash):
            raise HTTPException(status_code=400, detail="手机号或密码错误")
    elif data.code is not None:
        if data.code != settings.MOCK_SMS_CODE:
            raise HTTPException(status_code=400, detail="验证码错误")
    else:
        raise HTTPException(status_code=400, detail="请提供密码或验证码")
    return user
