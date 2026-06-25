"""Add nome_studio and onboarding_completato to amministratori

Revision ID: c3d4e5f6g7h8
Revises: b2c3d4e5f6g7
Create Date: 2026-04-01 19:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c3d4e5f6g7h8'
down_revision: Union[str, None] = 'b2c3d4e5f6g7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'amministratori',
        sa.Column('nome_studio', sa.String(200), nullable=True)
    )
    op.add_column(
        'amministratori',
        sa.Column('onboarding_completato', sa.Boolean(), nullable=False, server_default='false')
    )


def downgrade() -> None:
    op.drop_column('amministratori', 'onboarding_completato')
    op.drop_column('amministratori', 'nome_studio')
