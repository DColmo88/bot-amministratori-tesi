import re
from typing import Optional
from pydantic import BaseModel, EmailStr, field_validator


def _valida_password(v: str) -> str:
    if len(v) < 8:
        raise ValueError("La password deve essere di almeno 8 caratteri")
    if not re.search(r"[A-Za-z]", v):
        raise ValueError("La password deve contenere almeno una lettera")
    if not re.search(r"\d", v):
        raise ValueError("La password deve contenere almeno un numero")
    return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RegisterRequest(BaseModel):
    nome: str
    email: EmailStr
    password: str
    telefono: Optional[str] = None
    invite_token: Optional[str] = None

    @field_validator("password")
    @classmethod
    def password_valida(cls, v: str) -> str:
        return _valida_password(v)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    nuova_password: str

    @field_validator("nuova_password")
    @classmethod
    def nuova_password_valida(cls, v: str) -> str:
        return _valida_password(v)


class PasswordChange(BaseModel):
    password_attuale: str
    nuova_password: str

    @field_validator("nuova_password")
    @classmethod
    def nuova_password_valida(cls, v: str) -> str:
        return _valida_password(v)
