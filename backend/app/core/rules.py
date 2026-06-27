"""通用业务规则。"""
from decimal import Decimal

from app.models.enums import OrderStatus

# 1 亿元
DEPOSIT_THRESHOLD = Decimal("100000000")
DEPOSIT_HIGH = Decimal("10000")  # >= 1 亿
DEPOSIT_LOW = Decimal("5000")    # < 1 亿


def calc_deposit(project_amount: Decimal) -> Decimal:
    """按工程金额计算定金：>=1亿 → 10000，否则 5000。"""
    return DEPOSIT_HIGH if project_amount >= DEPOSIT_THRESHOLD else DEPOSIT_LOW


# 订单状态单向流转：待确认 → 已联系 → 洽谈中 → 已成交 / 已放弃
# 已成交、已放弃为终态，不可再变更（含不可逆）。
STATUS_FLOW: dict[OrderStatus, set[OrderStatus]] = {
    OrderStatus.PENDING: {OrderStatus.CONTACTED, OrderStatus.ABANDONED},
    OrderStatus.CONTACTED: {OrderStatus.NEGOTIATING, OrderStatus.ABANDONED},
    OrderStatus.NEGOTIATING: {OrderStatus.CLOSED, OrderStatus.ABANDONED},
    OrderStatus.CLOSED: set(),      # 终态
    OrderStatus.ABANDONED: set(),   # 终态
}


def can_transition(current: OrderStatus, target: OrderStatus) -> bool:
    """校验订单状态是否允许从 current 流转到 target（单向，不可逆）。"""
    if current == target:
        return False
    return target in STATUS_FLOW.get(current, set())
