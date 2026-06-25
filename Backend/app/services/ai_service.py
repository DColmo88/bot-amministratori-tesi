import json
import logging
import time

from openai import AsyncOpenAI

from app.config import settings

logger = logging.getLogger(__name__)

client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

SYSTEM_PROMPT = """Sei un assistente specializzato per amministratori di condominio italiani.
Analizza la segnalazione e classificala. Rispondi SOLO con JSON valido.

CATEGORIE: idraulico | elettrico | ascensore | struttura | riscaldamento | amministrativo | altro
URGENZA: bassa | media | alta | emergenza
AREE FISICHE: ascensore | tetto | cortile | scala | garage | appartamento | impianto_comune | altro

OUTPUT:
{
  "condominio_nome": "nome o null",
  "categoria": "...",
  "urgenza": "...",
  "area_fisica": "...",
  "descrizione_sintetica": "max 100 caratteri",
  "richiede_intervento": true/false,
  "emergenza_flag": true/false,
  "confidence": 0.0-1.0
}"""

# Costo per token GPT-4o (USD) — prezzi aggiornati marzo 2025
COSTO_INPUT_PER_TOKEN = 2.50 / 1_000_000
COSTO_OUTPUT_PER_TOKEN = 10.00 / 1_000_000

# Valori di fallback
FALLBACK_RESULT = {
    "condominio_nome": None,
    "categoria": "altro",
    "urgenza": "bassa",
    "area_fisica": "altro",
    "descrizione_sintetica": "Classificazione non riuscita",
    "richiede_intervento": False,
    "emergenza_flag": False,
    "confidence": 0.0,
}


async def classifica(testo: str) -> dict:
    """
    Classifica una segnalazione usando OpenAI GPT-4o.
    Restituisce un dict con i campi di classificazione.
    In caso di errore restituisce il fallback.
    Il dict include anche i metadati: prompt, raw_response, model,
    tokens_input, tokens_output, costo_stimato_usd, latenza_ms, successo, errore.
    """
    start_time = time.monotonic()
    prompt = f"Segnalazione da classificare:\n\n{testo}"
    meta: dict = {
        "prompt": prompt,
        "raw_response": "",
        "model": settings.OPENAI_MODEL,
        "tokens_input": None,
        "tokens_output": None,
        "costo_stimato_usd": None,
        "latenza_ms": None,
        "successo": False,
        "errore": None,
    }

    try:
        response = await client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            temperature=0,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": prompt},
            ],
        )

        latenza_ms = int((time.monotonic() - start_time) * 1000)
        meta["latenza_ms"] = latenza_ms

        raw_content = response.choices[0].message.content or ""
        meta["raw_response"] = raw_content

        # Token usage
        if response.usage:
            meta["tokens_input"] = response.usage.prompt_tokens
            meta["tokens_output"] = response.usage.completion_tokens
            meta["costo_stimato_usd"] = (
                response.usage.prompt_tokens * COSTO_INPUT_PER_TOKEN
                + response.usage.completion_tokens * COSTO_OUTPUT_PER_TOKEN
            )

        # Parse JSON
        parsed = json.loads(raw_content)

        # Validazione campi richiesti
        categorie_valide = {
            "idraulico", "elettrico", "ascensore", "struttura",
            "riscaldamento", "amministrativo", "altro",
        }
        urgenze_valide = {"bassa", "media", "alta", "emergenza"}
        aree_valide = {
            "ascensore", "tetto", "cortile", "scala", "garage",
            "appartamento", "impianto_comune", "altro",
        }

        if parsed.get("categoria") not in categorie_valide:
            parsed["categoria"] = "altro"
        if parsed.get("urgenza") not in urgenze_valide:
            parsed["urgenza"] = "bassa"
        if parsed.get("area_fisica") not in aree_valide:
            parsed["area_fisica"] = "altro"

        parsed.setdefault("descrizione_sintetica", "")
        parsed.setdefault("richiede_intervento", False)
        parsed.setdefault("emergenza_flag", False)
        parsed.setdefault("confidence", 0.0)

        meta["successo"] = True
        parsed["_meta"] = meta
        return parsed

    except Exception as e:
        latenza_ms = int((time.monotonic() - start_time) * 1000)
        meta["latenza_ms"] = latenza_ms
        meta["errore"] = str(e)
        logger.error("AI classification failed", extra={"errore": str(e)})

        result = dict(FALLBACK_RESULT)
        result["_meta"] = meta
        return result
