"""枚举常量。"""
import enum


class UserRole(str, enum.Enum):
    CUSTOMER = "customer"  # 外部客户
    ADMIN = "admin"        # 管理员


class UserStatus(str, enum.Enum):
    ACTIVE = "active"      # 启用
    DISABLED = "disabled"  # 禁用


class OrderStatus(str, enum.Enum):
    PENDING = "pending"        # 待确认
    CONTACTED = "contacted"    # 已联系
    NEGOTIATING = "negotiating"  # 洽谈中
    CLOSED = "closed"          # 已成交
    ABANDONED = "abandoned"    # 已放弃


class PaymentStatus(str, enum.Enum):
    UNPAID = "unpaid"  # 待支付
    PAID = "paid"      # 已支付（定金）


class ContentType(str, enum.Enum):
    NEWS = "news"      # 新闻
    CASE = "case"      # 案例
    MATERIAL = "material"  # 资料


class PublishStatus(str, enum.Enum):
    DRAFT = "draft"        # 草稿
    PUBLISHED = "published"  # 已发布
