from sqlalchemy import Table, Column, ForeignKey
from app.database import Base

condominio_professionista = Table(
    "condominio_professionista",
    Base.metadata,
    Column("condominio_id", ForeignKey("condomini.id", ondelete="CASCADE"), primary_key=True),
    Column("professionista_id", ForeignKey("professionisti.id", ondelete="CASCADE"), primary_key=True),
)
