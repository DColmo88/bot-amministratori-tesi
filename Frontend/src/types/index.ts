// ── Enums ──────────────────────────────────────────────
export type Canale = 'whatsapp' | 'telefono'

export type Categoria =
  | 'idraulico'
  | 'elettrico'
  | 'ascensore'
  | 'struttura'
  | 'riscaldamento'
  | 'amministrativo'
  | 'altro'

export type Urgenza = 'bassa' | 'media' | 'alta' | 'emergenza'

export type AreaFisica =
  | 'ascensore'
  | 'tetto'
  | 'cortile'
  | 'scala'
  | 'garage'
  | 'appartamento'
  | 'impianto_comune'
  | 'altro'

export type Stato = 'nuovo' | 'in_attesa' | 'assegnato' | 'chiuso'

// ── Models ─────────────────────────────────────────────
export interface Amministratore {
  id: string
  nome: string
  email: string
  telefono: string | null
  nome_studio: string | null
  vapi_configurato: boolean
  onboarding_completato: boolean
  creato_at: string
}

export interface Condominio {
  id: string
  amministratore_id: string
  nome: string
  indirizzo: string
  note: string | null
  dotazioni_presenti: string | null
  contatti_professionisti: string | null
  regolamento_sintetico: string | null
  prossima_assemblea: string | null
  info_aggiuntive: string | null
  professionisti_ids: string[]
  attivo: boolean
  creato_at: string
}

export interface Professionista {
  id: string
  amministratore_id: string
  nome: string
  categoria: Categoria
  telefono: string
  zona: string | null
  note: string | null
  condomini_ids: string[]
  attivo: boolean
  creato_at: string
}

export interface Conversazione {
  id: string
  amministratore_id: string
  condominio_id: string | null
  canale: Canale
  numero_mittente: string
  testo_originale: string | null
  trascrizione: string | null
  vapi_call_id: string | null
  categoria: Categoria | null
  urgenza: Urgenza | null
  area_fisica: AreaFisica | null
  descrizione_sintetica: string | null
  richiede_intervento: boolean | null
  emergenza_flag: boolean
  stato: Stato
  professionista_id: string | null
  assegnato_at: string | null
  chiuso_at: string | null
  message_id_esterno: string | null
  ai_elaborato: boolean
  errore_pipeline: string | null
  notifica_inviata: boolean | null
  notifica_admin_inviata: boolean | null
  notifica_professionista_inviata: boolean | null
  note_interne: string | null
  creato_at: string
  aggiornato_at: string | null
}

// ── API Responses ──────────────────────────────────────
export interface TokenResponse {
  access_token: string
  token_type: string
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  pages: number
}

// ── API Requests ───────────────────────────────────────
export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  nome: string
  email: string
  password: string
  telefono?: string
  invite_token?: string
}

export interface CondominioExtraction {
  nome: string | null
  indirizzo: string | null
  dotazioni_presenti: string | null
  contatti_professionisti: string | null
  regolamento_sintetico: string | null
  prossima_assemblea: string | null
  info_aggiuntive: string | null
}

export interface CondominioCreate {
  nome: string
  indirizzo: string
  note?: string
  dotazioni_presenti?: string
  contatti_professionisti?: string
  regolamento_sintetico?: string
  prossima_assemblea?: string
  info_aggiuntive?: string
  professionisti_ids?: string[]
}

export interface CondominioUpdate {
  nome?: string
  indirizzo?: string
  note?: string
  dotazioni_presenti?: string
  contatti_professionisti?: string
  regolamento_sintetico?: string
  prossima_assemblea?: string
  info_aggiuntive?: string
  professionisti_ids?: string[]
}

export interface ProfessionistaCreate {
  nome: string
  categoria: Categoria
  telefono: string
  zona?: string
  note?: string
  condomini_ids?: string[]
}

export interface ProfessionistaUpdate {
  nome?: string
  categoria?: Categoria
  telefono?: string
  zona?: string
  note?: string
  condomini_ids?: string[]
}

export interface StatoUpdate {
  stato: Stato
  nota?: string
}

export interface AssegnaProfessionista {
  professionista_id: string
}

export interface AmministratoreUpdate {
  nome?: string
  telefono?: string
  nome_studio?: string
}

export interface PasswordChange {
  password_attuale: string
  nuova_password: string
}

export interface AttivoToggle {
  attivo: boolean
}

// ── Filter params ──────────────────────────────────────
export interface ConversazioniFilters {
  stato?: Stato
  urgenza?: Urgenza
  categoria?: Categoria
  condominio_id?: string
  emergenza_flag?: boolean
  data_da?: string
  data_a?: string
  page?: number
  page_size?: number
}

export interface ProfessionistiFilters {
  categoria?: Categoria
  zona?: string
  attivo?: boolean
}

// ── Vapi Config ────────────────────────────────────────
export type NotificaLivello = 'disabilitato' | 'solo_emergenze' | 'alta_e_emergenze' | 'tutte'

export interface VapiConfig {
  id: string
  amministratore_id: string
  vapi_assistant_id: string | null
  vapi_phone_number: string | null
  system_prompt: string
  numero_emergenze: string | null
  model: string
  first_message: string
  end_call_message: string
  notifica_admin_livello: NotificaLivello
  aggiornato_at: string | null
  creato_at: string
}

export interface VapiConfigUpdate {
  system_prompt?: string
  numero_emergenze?: string
  model?: string
  first_message?: string
  end_call_message?: string
  notifica_admin_livello?: NotificaLivello
}

// ── Bulk Import ────────────────────────────────────────
export interface BulkInvalidRow {
  riga: number
  errori: string[]
}

export interface CondominioBulkPreviewResponse {
  valid: CondominioCreate[]
  invalid: BulkInvalidRow[]
}

export interface ProfessionistaBulkPreviewResponse {
  valid: ProfessionistaCreate[]
  invalid: BulkInvalidRow[]
}

export interface BulkConfirmResponse {
  importati: number
}
