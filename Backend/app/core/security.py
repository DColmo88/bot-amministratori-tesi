import uuid
import bcrypt
from datetime import datetime, timedelta, timezone
from typing import Optional

from jose import JWTError, jwt

from app.config import settings

ALGORITHM = "HS256"


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


def hash_password(password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    pw_bytes = password.encode("utf-8")
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(pw_bytes, salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against a hash using bcrypt."""
    try:
        pw_bytes = plain_password.encode("utf-8")
        h_bytes = hashed_password.encode("utf-8")
        return bcrypt.checkpw(pw_bytes, h_bytes)
    except Exception:
        return False


def create_access_token(amministratore_id: uuid.UUID) -> str:
    """Create a JWT access token with sub=amministratore_id and a unique jti."""
    expire = _now_utc() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {
        "sub": str(amministratore_id),
        "exp": expire,
        "jti": str(uuid.uuid4()),
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=ALGORITHM)


def decode_access_token(token: str) -> Optional[uuid.UUID]:
    """Decode a JWT and return the amministratore_id, or None if invalid."""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
        sub = payload.get("sub")
        if sub is None:
            return None
        return uuid.UUID(sub)
    except (JWTError, ValueError):
        return None


def decode_token_payload(token: str) -> Optional[dict]:
    """Decode a JWT and return the full payload dict, or None if invalid."""
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
    except (JWTError, ValueError):
        return None


def create_password_reset_token(amministratore_id: uuid.UUID, hashed_password: str) -> str:
    """Crea un JWT monouso per il reset della password (TTL 1 ora).
    Il frammento dell'hash attuale invalida il token dopo il primo utilizzo."""
    expire = _now_utc() + timedelta(hours=1)
    payload = {
        "sub": str(amministratore_id),
        "type": "password_reset",
        "ph": hashed_password[-8:],
        "exp": expire,
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=ALGORITHM)


def verify_password_reset_token(token: str, hashed_password: str) -> Optional[uuid.UUID]:
    """Verifica il token di reset. Restituisce l'UUID dell'admin se valido, None altrimenti."""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
        if payload.get("type") != "password_reset":
            return None
        if payload.get("ph") != hashed_password[-8:]:
            return None
        sub = payload.get("sub")
        if not sub:
            return None
        return uuid.UUID(sub)
    except (JWTError, ValueError):
        return None


def token_remaining_seconds(payload: dict) -> int:
    """Calcola i secondi residui di validità di un token dal suo payload."""
    exp = payload.get("exp")
    if exp is None:
        return 0
    exp_dt = datetime.fromtimestamp(exp, tz=timezone.utc)
    remaining = (exp_dt - _now_utc()).total_seconds()
    return max(0, int(remaining))
