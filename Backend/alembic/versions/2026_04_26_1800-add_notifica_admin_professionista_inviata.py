"""add notifica_admin_inviata and notifica_professionista_inviata to conversazioni

Revision ID: j0k1l2m3n4o5
Revises: i9j0k1l2m3n4
Create Date: 2026-04-26 18:00:00.000000

"""
from alembic import op
import sqlalchemy as sa

revision = 'j0k1l2m3n4o5'
down_revision = 'i9j0k1l2m3n4'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('conversazioni', sa.Column('notifica_admin_inviata', sa.Boolean(), nullable=True))
    op.add_column('conversazioni', sa.Column('notifica_professionista_inviata', sa.Boolean(), nullable=True))


def downgrade() -> None:
    op.drop_column('conversazioni', 'notifica_professionista_inviata')
    op.drop_column('conversazioni', 'notifica_admin_inviata')
