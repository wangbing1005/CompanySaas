"""后台管理（仅管理员）：用户 / 订单 / 内容。"""
import uuid
from datetime import date, datetime, time
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.core.database import get_db
from app.core.rules import can_transition
from app.models import (
    Content,
    Order,
    OrderLog,
    OrderStatus,
    PublishStatus,
    User,
    UserRole,
    UserStatus,
)
from app.schemas.schemas import (
    ContentCreateIn,
    ContentOut,
    OrderLogOut,
    OrderOut,
    OrderStatusUpdateIn,
    UserOut,
)

router = APIRouter(prefix="/api/admin", tags=["后台管理"], dependencies=[Depends(require_admin)])


# ---------- 用户管理 ----------
@router.get("/users", response_model=list[UserOut])
def list_users(
    keyword: str | None = Query(default=None),
    role: UserRole | None = Query(default=None),
    status: UserStatus | None = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(User)
    if keyword:
        q = q.filter((User.phone.like(f"%{keyword}%")) | (User.wechat.like(f"%{keyword}%")))
    if role is not None:
        q = q.filter(User.role == role)
    if status is not None:
        q = q.filter(User.status == status)
    return q.order_by(User.created_at.desc()).all()


@router.post("/users/{user_id}/toggle", response_model=UserOut)
def toggle_user(user_id: int, db: Session = Depends(get_db)):
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="用户不存在")
    user.status = (
        UserStatus.DISABLED if user.status == UserStatus.ACTIVE else UserStatus.ACTIVE
    )
    db.commit()
    db.refresh(user)
    return user


# ---------- 订单管理 ----------
@router.get("/orders", response_model=list[OrderOut])
def admin_list_orders(
    status: OrderStatus | None = Query(default=None),
    start: date | None = Query(default=None, description="起始日期 YYYY-MM-DD（含）"),
    end: date | None = Query(default=None, description="结束日期 YYYY-MM-DD（含）"),
    db: Session = Depends(get_db),
):
    q = db.query(Order)
    if status is not None:
        q = q.filter(Order.status == status)
    if start is not None:
        q = q.filter(Order.created_at >= datetime.combine(start, time.min))
    if end is not None:
        q = q.filter(Order.created_at <= datetime.combine(end, time.max))
    return q.order_by(Order.created_at.desc()).all()


@router.get("/orders/{order_id}/logs", response_model=list[OrderLogOut])
def admin_order_logs(order_id: int, db: Session = Depends(get_db)):
    order = db.get(Order, order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="订单不存在")
    return order.logs


@router.post("/orders/{order_id}/status", response_model=OrderOut)
def admin_update_order_status(
    order_id: int,
    data: OrderStatusUpdateIn,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    order = db.get(Order, order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="订单不存在")
    old = order.status
    # 单向流转校验：已成交/已放弃为终态不可逆，且不能跳级或回退
    if not can_transition(old, data.status):
        raise HTTPException(
            status_code=400,
            detail=f"不允许的状态变更：{old.value} → {data.status.value}",
        )
    order.status = data.status
    # 状态变更自动记录日志
    db.add(OrderLog(
        order_id=order.id,
        operator_id=admin.id,
        from_status=old,
        to_status=data.status,
        note=data.note,
    ))
    db.commit()
    db.refresh(order)
    return order


# ---------- 内容管理 ----------
# 上传目录：static/uploads
UPLOAD_DIR = Path(__file__).resolve().parent.parent.parent / "static" / "uploads"
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5MB


@router.post("/upload")
async def admin_upload(file: UploadFile = File(...)):
    """上传文档，目前仅支持 .txt。返回可访问的 URL。"""
    filename = file.filename or ""
    if not filename.lower().endswith(".txt"):
        raise HTTPException(status_code=400, detail="目前仅支持上传 .txt 文件")
    content = await file.read()
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="文件过大，单文件不超过 5MB")
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    # 用随机名避免覆盖与中文路径问题，保留 .txt 后缀
    saved_name = f"{uuid.uuid4().hex}.txt"
    (UPLOAD_DIR / saved_name).write_bytes(content)
    return {"url": f"/saas/uploads/{saved_name}", "original_name": filename}


@router.get("/contents", response_model=list[ContentOut])
def admin_list_contents(db: Session = Depends(get_db)):
    return db.query(Content).order_by(Content.created_at.desc()).all()


@router.post("/contents", response_model=ContentOut)
def admin_create_content(
    data: ContentCreateIn,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    content = Content(**data.model_dump(), created_by=admin.id)
    db.add(content)
    db.commit()
    db.refresh(content)
    return content


@router.put("/contents/{content_id}", response_model=ContentOut)
def admin_update_content(
    content_id: int,
    data: ContentCreateIn,
    db: Session = Depends(get_db),
):
    content = db.get(Content, content_id)
    if content is None:
        raise HTTPException(status_code=404, detail="内容不存在")
    for k, v in data.model_dump().items():
        setattr(content, k, v)
    db.commit()
    db.refresh(content)
    return content


@router.delete("/contents/{content_id}")
def admin_delete_content(content_id: int, db: Session = Depends(get_db)):
    content = db.get(Content, content_id)
    if content is None:
        raise HTTPException(status_code=404, detail="内容不存在")
    db.delete(content)
    db.commit()
    return {"ok": True}
