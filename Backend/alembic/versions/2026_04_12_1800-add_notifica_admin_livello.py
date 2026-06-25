"""Add notifica_admin_livello to vapi_configs

Revision ID: f6g7h8i9j0k1
Revises: e5f6g7h8i9j0
Create Date: 2026-04-12 18:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'f6g7h8i9j0k1'
down_revision: Union[str, None] = 'e5f6g7h8i9j0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE TYPE notifica_livello_enum AS ENUM ('disabilitato', 'solo_emergenze', 'alta_e_emergenze', 'tutte')")
    op.add_column(
        'vapi_configs',
        sa.Column(
            'notifica_admin_livello',
            sa.Enum('disabilitato', 'solo_emergenze', 'alta_e_emergenze', 'tutte',
                    name='notifica_livello_enum'),
            nullable=False,
            server_default='solo_emergenze',
        )
    )


def downgrade() -> None:
    op.drop_column('vapi_configs', 'notifica_admin_livello')
    op.execute("DROP TYPE notifica_livello_enum")
