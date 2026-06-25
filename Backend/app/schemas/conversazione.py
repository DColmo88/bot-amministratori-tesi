import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel

from app.models.conversazione import (
    CategoriaEnum, UrgenzaEnum, AreaFisicaEnum, StatoEnum, CanaleEnum,
)


class ConversazioneOut(BaseModel):
    id: uuid.UUID
    amministratore_id: uuid.UUID
    condominio_id: Optional[uuid.UUID] = None
    canale: CanaleEnum
    numero_mittente: str
    testo_originale: Optional[str] = None
    trascrizione: Optional[str] = None
    vapi_call_id: Optional[str] = None
    categoria: Optional[CategoriaEnum] = None
    urgenza: Optional[UrgenzaEnum] = None
    area_fisica: Optional[AreaFisicaEnum] = None
    descrizione_sintetica: Optional[str] = None
    richiede_intervento: Optional[bool] = None
    emergenza_flag: bool
    stato: StatoEnum
    professionista_id: Optional[uuid.UUID] = None
    assegnato_at: Optional[datetime] = None
    chiuso_at: Optional[datetime] = None
    message_id_esterno: Optional[str] = None
    ai_elaborato: bool
    errore_pipeline: Optional[str] = None
    notifica_inviata: Optional[bool] = None
    notifica_admin_inviata: Optional[bool] = None
    notifica_professionista_inviata: Optional[bool] = None
    note_interne: Optional[str] = None
    creato_at: datetime
    aggiornato_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class ConversazioneListResponse(BaseModel):
    items: list[ConversazioneOut]
    total: int
    page: int
    pages: int


class StatoUpdate(BaseModel):
    stato: StatoEnum


class AssegnaProfessionista(BaseModel):
    professionista_id: uuid.UUID


class NoteInterneUpdate(BaseModel):
    note_interne: Optional[str] = None
