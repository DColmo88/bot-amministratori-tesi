"""Make ai_log.conversazione_id nullable and add tipo column

Revision ID: e5f6g7h8i9j0
Revises: d4e5f6g7h8i9
Create Date: 2026-04-10 14:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e5f6g7h8i9j0'
down_revision: Union[str, None] = 'd4e5f6g7h8i9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column(
        'ai_logs', 'conversazione_id',
        existing_type=sa.UUID(),
        nullable=True,
    )
    op.add_column(
        'ai_logs',
        sa.Column('tipo', sa.String(50), nullable=False, server_default='classificazione'),
    )


def downgrade() -> None:
    op.drop_column('ai_logs', 'tipo')
    op.alter_column(
        'ai_logs', 'conversazione_id',
        existing_type=sa.UUID(),
        nullable=False,
    )
