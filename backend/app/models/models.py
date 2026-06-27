"""数据模型：用户、订单、订单状态日志、内容。"""
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    DECIMAL,
    BigInteger,
    DateTime,
    Enum,
    ForeignKey,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import (
    ContentType,
    OrderStatus,
    PaymentStatus,
    PublishStatus,
    UserRole,
    UserStatus,
)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    phone: Mapped[str] = mapped_column(String(20), unique=True, index=True, nullable=False)
    wechat: Mapped[str | None] = mapped_column(String(64), nullable=True)  # 注册不填，下单时填
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(Enum(UserRole), default=UserRole.CUSTOMER, nullable=False)
    status: Mapped[UserStatus] = mapped_column(Enum(UserStatus), default=UserStatus.ACTIVE, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)

    orders: Mapped[list["Order"]] = relationship(back_populates="customer")


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)

    project_name: Mapped[str] = mapped_column(String(255), nullable=False)        # 工程名称
    project_amount: Mapped[Decimal] = mapped_column(DECIMAL(18, 2), nullable=False)  # 工程金额
    deposit: Mapped[Decimal] = mapped_column(DECIMAL(18, 2), nullable=False)        # 定金（自动计算）
    project_location: Mapped[str] = mapped_column(String(255), nullable=False)     # 工程地点
    project_type: Mapped[str] = mapped_column(String(64), nullable=False)          # 工程类型
    project_desc: Mapped[str | None] = mapped_column(Text, nullable=True)          # 工程描述

    contact_name: Mapped[str] = mapped_column(String(64), nullable=False)          # 联系人姓名
    contact_phone: Mapped[str] = mapped_column(String(20), nullable=False)         # 联系人手机号
    contact_wechat: Mapped[str] = mapped_column(String(64), nullable=False)        # 联系人微信号
    remark: Mapped[str | None] = mapped_column(Text, nullable=True)                # 备注

    status: Mapped[OrderStatus] = mapped_column(Enum(OrderStatus), default=OrderStatus.PENDING, nullable=False)
    payment_status: Mapped[PaymentStatus] = mapped_column(Enum(PaymentStatus), default=PaymentStatus.UNPAID, nullable=False)  # 定金支付状态
    paid_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)  # 支付完成时间
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)

    customer: Mapped["User"] = relationship(back_populates="orders")
    logs: Mapped[list["OrderLog"]] = relationship(back_populates="order", order_by="OrderLog.created_at")


class OrderLog(Base):
    """订单状态变更日志（含管理员跟进备注，仅后台可见）。"""
    __tablename__ = "order_logs"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), index=True, nullable=False)
    operator_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    from_status: Mapped[OrderStatus | None] = mapped_column(Enum(OrderStatus), nullable=True)
    to_status: Mapped[OrderStatus] = mapped_column(Enum(OrderStatus), nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)  # 跟进备注
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)

    order: Mapped["Order"] = relationship(back_populates="logs")


class Content(Base):
    """内容：新闻 / 案例 / 资料。"""
    __tablename__ = "contents"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    type: Mapped[ContentType] = mapped_column(Enum(ContentType), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    body: Mapped[str | None] = mapped_column(Text, nullable=True)
    cover_image: Mapped[str | None] = mapped_column(String(512), nullable=True)
    attachment: Mapped[str | None] = mapped_column(String(512), nullable=True)
    publish_status: Mapped[PublishStatus] = mapped_column(Enum(PublishStatus), default=PublishStatus.DRAFT, nullable=False)
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)  # 审计用
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)
