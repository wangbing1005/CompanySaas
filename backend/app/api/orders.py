"""订单：下单 / 我的订单 / 详情 / 支付。"""
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.rules import calc_deposit
from app.models import Order, OrderStatus, PaymentStatus, User
from app.schemas.schemas import OrderCreateIn, OrderOut, OrderStatusLogOut

router = APIRouter(prefix="/api/orders", tags=["订单"])


@router.post("", response_model=OrderOut)
def create_order(
    data: OrderCreateIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    order = Order(
        customer_id=user.id,
        project_name=data.project_name,
        project_amount=data.project_amount,
        deposit=data.deposit if data.deposit is not None else calc_deposit(data.project_amount),  # 客户传了定金就用客户的，没传则自动计算
        project_location=data.project_location,
        project_type=data.project_type,
        project_desc=data.project_desc,
        contact_name=data.contact_name,
        contact_phone=data.contact_phone,
        contact_wechat=data.contact_wechat,
        remark=data.remark,
        status=OrderStatus.PENDING,
    )
    db.add(order)
    db.commit()
    db.refresh(order)
    return order


@router.get("", response_model=list[OrderOut])
def my_orders(
    status: OrderStatus | None = Query(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    q = db.query(Order).filter(Order.customer_id == user.id)
    if status is not None:
        q = q.filter(Order.status == status)
    return q.order_by(Order.created_at.desc()).all()


@router.get("/{order_id}", response_model=OrderOut)
def order_detail(
    order_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    order = db.get(Order, order_id)
    # 客户只能看自己的订单；客户视角不返回内部跟进备注
    if order is None or order.customer_id != user.id:
        raise HTTPException(status_code=404, detail="订单不存在")
    return order


@router.get("/{order_id}/logs", response_model=list[OrderStatusLogOut])
def order_status_logs(
    order_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """客户查看自己订单的状态变更历史（仅状态流转，不含内部备注）。"""
    order = db.get(Order, order_id)
    if order is None or order.customer_id != user.id:
        raise HTTPException(status_code=404, detail="订单不存在")
    return sorted(order.logs, key=lambda log: log.created_at)


@router.post("/{order_id}/pay", response_model=OrderOut)
def pay_order(
    order_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """模拟支付定金：客户在支付二维码弹窗点击「确认支付」后调用，幂等。"""
    order = db.get(Order, order_id)
    if order is None or order.customer_id != user.id:
        raise HTTPException(status_code=404, detail="订单不存在")
    if order.payment_status == PaymentStatus.PAID:
        return order  # 已支付，幂等返回
    order.payment_status = PaymentStatus.PAID
    order.paid_at = datetime.now()
    db.commit()
    db.refresh(order)
    return order
