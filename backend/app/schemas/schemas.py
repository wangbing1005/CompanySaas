"""Pydantic 请求/响应模型。"""
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict

from app.models.enums import ContentType, OrderStatus, PaymentStatus, PublishStatus, UserRole, UserStatus


# ---------- 认证 ----------
class RegisterIn(BaseModel):
    phone: str
    password: str


class LoginIn(BaseModel):
    phone: str
    password: str | None = None
    code: str | None = None  # 验证码登录（MVP 固定码）


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    phone: str
    wechat: str | None
    role: UserRole
    status: UserStatus
    created_at: datetime


# ---------- 订单 ----------
class OrderCreateIn(BaseModel):
    project_name: str
    project_amount: Decimal
    deposit: Decimal | None = None  # 可选，前端传了就用，未传则按规则计算
    project_location: str
    project_type: str
    project_desc: str | None = None
    contact_name: str
    contact_phone: str
    contact_wechat: str
    remark: str | None = None


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    customer_id: int
    project_name: str
    project_amount: Decimal
    deposit: Decimal
    project_location: str
    project_type: str
    project_desc: str | None
    contact_name: str
    contact_phone: str
    contact_wechat: str
    remark: str | None
    status: OrderStatus
    payment_status: PaymentStatus
    paid_at: datetime | None
    created_at: datetime


class OrderLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    from_status: OrderStatus | None
    to_status: OrderStatus
    note: str | None
    created_at: datetime


# 客户视角：仅可见状态变更，不含内部跟进备注 note
class OrderStatusLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    from_status: OrderStatus | None
    to_status: OrderStatus
    created_at: datetime


class OrderStatusUpdateIn(BaseModel):
    status: OrderStatus
    note: str | None = None


# ---------- 内容 ----------
class ContentCreateIn(BaseModel):
    type: ContentType
    title: str
    category: str
    body: str | None = None
    cover_image: str | None = None
    attachment: str | None = None
    publish_status: PublishStatus = PublishStatus.DRAFT


class ContentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    type: ContentType
    title: str
    category: str
    body: str | None
    cover_image: str | None
    attachment: str | None
    publish_status: PublishStatus
    created_at: datetime
    updated_at: datetime
