import json
import logging
import time

from openai import AsyncOpenAI

from app.config import settings

logger = logging.getLogger(__name__)

client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

EXTRACTION_SYSTEM_PROMPT = """Sei un assistente specializzato per amministratori di condominio italiani.
Ti verrà fornito il testo estratto da un documento condominiale (regolamento, verbale assemblea, scheda tecnica, ecc.).

Analizza il documento e estrai le seguenti informazioni, se presenti nel testo.
Se un'informazione NON è presente nel documento, restituisci null per quel campo.
Non inventare informazioni non presenti nel documento.

Rispondi SOLO con JSON valido.

OUTPUT:
{
  "nome": "nome del condominio, se menzionato, altrimenti null",
  "indirizzo": "indirizzo completo del condominio, se menzionato, altrimenti null",
  "dotazioni_presenti": "Per ogni dotazione, impianto o spazio comune menzionato nel documento (ascensore, piscina, sala giochi, palestra, giardino, garage, lavanderia, sala riunioni, caldaia centralizzata, ecc.) elenca: il nome della dotazione e le relative regole d'uso estratte dal documento (orari, prenotazione, divieti, responsabilità, ecc.). Formato: '- [Nome dotazione]: [regole d'uso]'. Se non ci sono dotazioni menzionate, restituisci null.",
  "contatti_professionisti": "contatti di professionisti o artigiani menzionati nel documento (idraulico, elettricista, ecc.), altrimenti null",
"regolamento_sintetico": "sintesi completa e dettagliata delle regole principali del condominio in massimo 1200 parole. Includi: orari di silenzio, uso degli spazi comuni, animali domestici, parcheggio, raccolta differenziata, lavori e rumori, ospiti, comportamenti vietati, obblighi dei condomini e qualsiasi altra regola rilevante presente nel documento. Altrimenti null.",
  "prossima_assemblea": "informazioni sulla prossima assemblea condominiale (data, ora, luogo, ordine del giorno), altrimenti null",
  "info_aggiuntive": "altre informazioni rilevanti per la gestione del condominio non coperte dai campi precedenti, altrimenti null"
}"""

# Costo per token GPT-4o (USD)
COSTO_INPUT_PER_TOKEN = 2.50 / 1_000_000
COSTO_OUTPUT_PER_TOKEN = 10.00 / 1_000_000

EXTRACTION_FIELDS = [
    "nome", "indirizzo", "dotazioni_presenti", "contatti_professionisti",
    "regolamento_sintetico", "prossima_assemblea",
    "info_aggiuntive",
]


async def estrai_campi_condominio(testo_documento: str) -> dict:
    """
    Invia il testo estratto da un documento a GPT-4o per estrarre
    i campi strutturati di un condominio.
    Restituisce un dict con i campi + _meta per logging.
    """
    start_time = time.monotonic()
    prompt = f"Testo del documento condominiale da analizzare:\n\n{testo_documento}"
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
                {"role": "system", "content": EXTRACTION_SYSTEM_PROMPT},
                {"role": "user", "content": prompt},
            ],
        )

        latenza_ms = int((time.monotonic() - start_time) * 1000)
        meta["latenza_ms"] = latenza_ms

        raw_content = response.choices[0].message.content or ""
        meta["raw_response"] = raw_content

        if response.usage:
            meta["tokens_input"] = response.usage.prompt_tokens
            meta["tokens_output"] = response.usage.completion_tokens
            meta["costo_stimato_usd"] = (
                response.usage.prompt_tokens * COSTO_INPUT_PER_TOKEN
                + response.usage.completion_tokens * COSTO_OUTPUT_PER_TOKEN
            )

        parsed = json.loads(raw_content)

        # Assicura che ogni campo sia stringa o None
        result = {}
        for field in EXTRACTION_FIELDS:
            value = parsed.get(field)
            if isinstance(value, str) and value.strip():
                result[field] = value.strip()
            else:
                result[field] = None

        meta["successo"] = True
        result["_meta"] = meta
        return result

    except Exception as e:
        latenza_ms = int((time.monotonic() - start_time) * 1000)
        meta["latenza_ms"] = latenza_ms
        meta["errore"] = str(e)
        logger.error("AI document extraction failed", extra={"errore": str(e)})

        result = {field: None for field in EXTRACTION_FIELDS}
        result["_meta"] = meta
        return result
