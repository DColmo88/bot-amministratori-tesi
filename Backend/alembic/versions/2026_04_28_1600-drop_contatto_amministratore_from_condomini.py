"""drop contatto_amministratore from condomini

Revision ID: p1q2r3s4t5u6
Revises: j0k1l2m3n4o5
Create Date: 2026-04-28 16:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


revision = 'p1q2r3s4t5u6'
down_revision = 'j0k1l2m3n4o5'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_column('condomini', 'contatto_amministratore')


def downgrade() -> None:
    op.add_column('condomini', sa.Column('contatto_amministratore', sa.Text(), nullable=True))
