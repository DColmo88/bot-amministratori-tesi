"""Add errore_pipeline and notifica_inviata to conversazioni

Revision ID: h8i9j0k1l2m3
Revises: g7h8i9j0k1l2
Create Date: 2026-04-14 14:00:00.000000

Nuovi campi per tracciare errori pipeline e stato notifiche:
- errore_pipeline: testo errore se classificazione AI o notifica fallisce
- notifica_inviata: True/False/None per tracciare se l'SMS è stato inviato
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'h8i9j0k1l2m3'
down_revision: Union[str, None] = 'g7h8i9j0k1l2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'conversazioni',
        sa.Column('errore_pipeline', sa.Text(), nullable=True),
    )
    op.add_column(
        'conversazioni',
        sa.Column('notifica_inviata', sa.Boolean(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column('conversazioni', 'notifica_inviata')
    op.drop_column('conversazioni', 'errore_pipeline')
