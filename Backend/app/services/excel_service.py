"""Generazione template Excel e parsing file per bulk import."""
from __future__ import annotations
from io import BytesIO
from typing import Optional
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter

_VALID_CATEGORIE = {
    "idraulico", "elettrico", "ascensore",
    "struttura", "riscaldamento", "amministrativo", "altro",
}

# (nome_colonna, obbligatorio, descrizione, max_len)
_CONDOMINI_COLS: list[tuple[str, bool, str, int | None]] = [
    ("nome", True, "Nome del condominio", 200),
    ("indirizzo", True, "Indirizzo completo", 300),
    ("note", False, "Note libere", None),
    ("dotazioni_presenti", False, "Dotazioni presenti", None),
    ("regolamento_sintetico", False, "Sintesi del regolamento", None),
    ("prossima_assemblea", False, "Data/info prossima assemblea", None),
]

_PROFESSIONISTI_COLS: list[tuple[str, bool, str, int | None]] = [
    ("nome", True, "Nome del professionista", 100),
    ("categoria", True, f"Uno tra: {', '.join(sorted(_VALID_CATEGORIE))}", None),
    ("telefono", True, "Numero di telefono", 20),
    ("zona", False, "Zona di competenza", 200),
    ("note", False, "Note libere", None),
]


def _build_template(cols: list[tuple[str, bool, str, int | None]]) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Dati"

    header_fill = PatternFill("solid", fgColor="2563EB")
    header_font = Font(color="FFFFFF", bold=True)

    for idx, (name, required, _, _max) in enumerate(cols, 1):
        cell = ws.cell(row=1, column=idx, value=f"{name} *" if required else name)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center")
        ws.column_dimensions[get_column_letter(idx)].width = 28

    ws.freeze_panes = "A2"

    ws_i = wb.create_sheet("Istruzioni")
    ws_i.cell(row=1, column=1, value="Istruzioni per la compilazione")
    ws_i.cell(row=1, column=1).font = Font(bold=True, size=12)
    ws_i.cell(row=2, column=1, value="Le colonne con * sono obbligatorie. Non modificare l'ordine delle colonne.")
    for i, (name, required, desc, max_len) in enumerate(cols, 4):
        label = "[obbligatorio]" if required else "[opzionale]"
        note = f" (max {max_len} caratteri)" if max_len else ""
        ws_i.cell(row=i, column=1, value=f"{label} {name}: {desc}{note}")
    ws_i.column_dimensions["A"].width = 80

    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()


def generate_condomini_template() -> bytes:
    return _build_template(_CONDOMINI_COLS)


def generate_professionisti_template() -> bytes:
    return _build_template(_PROFESSIONISTI_COLS)


def _parse_sheet(
    file_bytes: bytes,
    cols: list[tuple[str, bool, str, int | None]],
) -> tuple[list[tuple[int, dict]], list[dict]]:
    """Parsa il foglio attivo, ritorna (righe_valide_con_riga, righe_invalide)."""
    try:
        wb = load_workbook(BytesIO(file_bytes), data_only=True)
    except Exception:
        raise ValueError("File non leggibile. Assicurati di usare il template fornito (.xlsx).")
    ws = wb.active

    MAX_ROWS = 5000
    if ws.max_row and ws.max_row > MAX_ROWS + 1:  # +1 per l'header
        raise ValueError(f"Il file contiene troppi dati. Massimo {MAX_ROWS} righe consentite.")

    valid: list[tuple[int, dict]] = []
    invalid: list[dict] = []
    col_names = [c[0] for c in cols]

    for row_idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
        values = [str(v).strip() if v is not None else "" for v in row]

        if all(v == "" for v in values):
            continue

        row_data: dict[str, str] = {}
        for i, col_name in enumerate(col_names):
            row_data[col_name] = values[i] if i < len(values) else ""

        errors: list[str] = []
        for col_name, required, _, _ in cols:
            if required and not row_data.get(col_name):
                errors.append(f'campo "{col_name}" obbligatorio mancante')

        if errors:
            invalid.append({"riga": row_idx, "errori": errors})
        else:
            valid.append((row_idx, row_data))

    return valid, invalid


def _none_if_empty(val: str) -> str | None:
    return val if val else None


def parse_condomini_excel(file_bytes: bytes) -> tuple[list[dict], list[dict]]:
    """Ritorna (valid_rows, invalid_rows). valid_rows pronti per CondominioCreate."""
    valid_raw, invalid = _parse_sheet(file_bytes, _CONDOMINI_COLS)

    final_valid: list[dict] = []
    final_invalid: list[dict] = list(invalid)

    for row_idx, row in valid_raw:
        errors: list[str] = []
        if len(row["nome"]) > 200:
            errors.append('campo "nome" troppo lungo (max 200 caratteri)')
        if len(row["indirizzo"]) > 300:
            errors.append('campo "indirizzo" troppo lungo (max 300 caratteri)')

        if errors:
            final_invalid.append({"riga": row_idx, "errori": errors})
        else:
            final_valid.append({
                "nome": row["nome"],
                "indirizzo": row["indirizzo"],
                "note": _none_if_empty(row.get("note", "")),
                "dotazioni_presenti": _none_if_empty(row.get("dotazioni_presenti", "")),
                "regolamento_sintetico": _none_if_empty(row.get("regolamento_sintetico", "")),
                "prossima_assemblea": _none_if_empty(row.get("prossima_assemblea", "")),
            })

    return final_valid, final_invalid


def parse_professionisti_excel(file_bytes: bytes) -> tuple[list[dict], list[dict]]:
    """Ritorna (valid_rows, invalid_rows). valid_rows pronti per ProfessionistaCreate."""
    valid_raw, invalid = _parse_sheet(file_bytes, _PROFESSIONISTI_COLS)

    final_valid: list[dict] = []
    final_invalid: list[dict] = list(invalid)

    for row_idx, row in valid_raw:
        errors: list[str] = []

        if len(row["nome"]) > 100:
            errors.append('campo "nome" troppo lungo (max 100 caratteri)')
        if len(row["telefono"]) > 20:
            errors.append('campo "telefono" troppo lungo (max 20 caratteri)')
        if row.get("zona") and len(row["zona"]) > 200:
            errors.append('campo "zona" troppo lungo (max 200 caratteri)')

        cat = row.get("categoria", "").strip().lower()
        if cat not in _VALID_CATEGORIE:
            errors.append(
                f'campo "categoria" non valido "{row.get("categoria")}". '
                f'Valori accettati: {", ".join(sorted(_VALID_CATEGORIE))}'
            )

        if errors:
            final_invalid.append({"riga": row_idx, "errori": errors})
        else:
            final_valid.append({
                "nome": row["nome"],
                "categoria": cat,
                "telefono": row["telefono"],
                "zona": _none_if_empty(row.get("zona", "")),
                "note": _none_if_empty(row.get("note", "")),
            })

    return final_valid, final_invalid
