"""Make numero_mittente nullable and add index

Revision ID: g7h8i9j0k1l2
Revises: f6g7h8i9j0k1
Create Date: 2026-04-14 12:00:00.000000

Modifiche:
- numero_mittente diventa nullable (per chiamate senza numero identificato)
- Aggiunto indice su numero_mittente (usato nel fallback di match_condominio)
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'g7h8i9j0k1l2'
down_revision: Union[str, None] = 'f6g7h8i9j0k1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Rende numero_mittente nullable (prima era NOT NULL)
    op.alter_column(
        'conversazioni',
        'numero_mittente',
        existing_type=sa.String(length=30),
        nullable=True,
    )

    # Aggiunge indice per le query di fallback in match_condominio
    op.create_index(
        'ix_conversazioni_numero_mittente',
        'conversazioni',
        ['numero_mittente'],
    )


def downgrade() -> None:
    op.drop_index('ix_conversazioni_numero_mittente', table_name='conversazioni')

    # Ripristina NOT NULL — attenzione: fallisce se ci sono righe con NULL
    op.alter_column(
        'conversazioni',
        'numero_mittente',
        existing_type=sa.String(length=30),
        nullable=False,
    )
