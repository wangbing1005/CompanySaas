"""add order payment fields

Revision ID: c1a2b3d4e5f6
Revises: abb7a631676f
Create Date: 2026-06-27 14:40:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'c1a2b3d4e5f6'
down_revision: Union[str, None] = 'abb7a631676f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 定金支付状态：已有订单默认 UNPAID（待支付）
    op.add_column(
        'orders',
        sa.Column(
            'payment_status',
            sa.Enum('UNPAID', 'PAID', name='paymentstatus'),
            nullable=False,
            server_default='UNPAID',
        ),
    )
    op.add_column('orders', sa.Column('paid_at', sa.DateTime(), nullable=True))


def downgrade() -> None:
    op.drop_column('orders', 'paid_at')
    op.drop_column('orders', 'payment_status')
