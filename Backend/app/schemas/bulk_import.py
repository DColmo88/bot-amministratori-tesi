"""Schemi Pydantic per gli endpoint di bulk import."""
from typing import List
from pydantic import BaseModel

from app.schemas.condominio import CondominioCreate
from app.schemas.professionista import ProfessionistaCreate


class BulkInvalidRow(BaseModel):
    riga: int
    errori: List[str]


class CondominioBulkPreviewResponse(BaseModel):
    valid: List[CondominioCreate]
    invalid: List[BulkInvalidRow]


class CondominioBulkConfirmRequest(BaseModel):
    righe: List[CondominioCreate]


class ProfessionistaBulkPreviewResponse(BaseModel):
    valid: List[ProfessionistaCreate]
    invalid: List[BulkInvalidRow]


class ProfessionistaBulkConfirmRequest(BaseModel):
    righe: List[ProfessionistaCreate]


class BulkConfirmResponse(BaseModel):
    importati: int
