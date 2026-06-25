"""Add vapi_phone_number to vapi_configs

Revision ID: i9j0k1l2m3n4
Revises: h8i9j0k1l2m3
Create Date: 2026-04-26 16:00:00.000000

Aggiunge vapi_phone_number a vapi_configs per memorizzare il numero di
telefono Vapi associato all'assistant. Viene sincronizzato da Vapi ad
ogni login dell'amministratore.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'i9j0k1l2m3n4'
down_revision: Union[str, None] = 'h8i9j0k1l2m3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'vapi_configs',
        sa.Column('vapi_phone_number', sa.String(30), nullable=True),
    )


def downgrade() -> None:
    op.drop_column('vapi_configs', 'vapi_phone_number')
