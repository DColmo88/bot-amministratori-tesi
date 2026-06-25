"""Add vapi_assistant_id to vapi_configs

Revision ID: a1b2c3d4e5f6
Revises: 788c51ee1068
Create Date: 2026-03-15 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, None] = '788c51ee1068'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'vapi_configs',
        sa.Column('vapi_assistant_id', sa.String(100), nullable=True)
    )


def downgrade() -> None:
    op.drop_column('vapi_configs', 'vapi_assistant_id')
