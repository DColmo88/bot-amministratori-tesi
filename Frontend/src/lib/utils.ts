import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import type { Stato, Urgenza, Categoria } from "@/types"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Extracts a human-readable string from an Axios error with a FastAPI response.
 * Handles both simple string detail ("Email già in uso") and Pydantic 422 arrays
 * ([{type, loc, msg, input, ctx}]).
 */
export function extractErrorMessage(err: unknown, fallback = 'Si è verificato un errore. Riprova.'): string {
  const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail
  if (!detail) return fallback
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0]
    if (typeof first === 'object' && first !== null && 'msg' in first) {
      return String((first as { msg: string }).msg)
    }
  }
  return fallback
}

// ── Badge color maps ───────────────────────────────────
export const urgenzaColor: Record<Urgenza, string> = {
  bassa: 'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700',
  media: 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/40 dark:text-yellow-300 dark:border-yellow-800',
  alta: 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/40 dark:text-orange-300 dark:border-orange-800',
  emergenza: 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/40 dark:text-red-300 dark:border-red-800',
}

export const statoColor: Record<Stato, string> = {
  nuovo: 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-800',
  in_attesa: 'bg-yellow-100 text-yellow-700 border-yellow-200 dark:bg-yellow-900/40 dark:text-yellow-300 dark:border-yellow-800',
  assegnato: 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-800',
  chiuso: 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700',
}

export const categoriaColor: Record<Categoria, string> = {
  idraulico: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300',
  elettrico: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  ascensore: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
  struttura: 'bg-stone-100 text-stone-800 dark:bg-stone-900/40 dark:text-stone-300',
  riscaldamento: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  amministrativo: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  altro: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
}

// ── Label maps ─────────────────────────────────────────
export const urgenzaLabel: Record<Urgenza, string> = {
  bassa: 'Bassa',
  media: 'Media',
  alta: 'Alta',
  emergenza: 'Emergenza',
}

export const statoLabel: Record<Stato, string> = {
  nuovo: 'Nuovo',
  in_attesa: 'In Attesa',
  assegnato: 'Assegnato',
  chiuso: 'Chiuso',
}

export const categoriaLabel: Record<Categoria, string> = {
  idraulico: 'Idraulico',
  elettrico: 'Elettrico',
  ascensore: 'Ascensore',
  struttura: 'Struttura',
  riscaldamento: 'Riscaldamento',
  amministrativo: 'Amministrativo',
  altro: 'Altro',
}

export const canaleLabel: Record<string, string> = {
  whatsapp: 'WhatsApp',
  telefono: 'Telefono',
}

export const areaFisicaLabel: Record<string, string> = {
  ascensore: 'Ascensore',
  tetto: 'Tetto',
  cortile: 'Cortile',
  scala: 'Scala',
  garage: 'Garage',
  appartamento: 'Appartamento',
  impianto_comune: 'Impianto Comune',
  altro: 'Altro',
}

// ── State transitions ──────────────────────────────────
export const TRANSIZIONI: Record<Stato, Stato[]> = {
  nuovo: ['in_attesa', 'assegnato', 'chiuso'],
  in_attesa: ['assegnato', 'chiuso'],
  assegnato: ['chiuso'],
  chiuso: [],
}

// ── Calendar color by urgency ──────────────────────────
export const urgenzaCalendarColor: Record<Urgenza, string> = {
  emergenza: '#ef4444',
  alta: '#f97316',
  media: '#eab308',
  bassa: '#9ca3af',
}

// ── All categories list ────────────────────────────────
export const CATEGORIE: Categoria[] = [
  'idraulico', 'elettrico', 'ascensore', 'struttura',
  'riscaldamento', 'amministrativo', 'altro',
]

export const URGENZE: Urgenza[] = ['bassa', 'media', 'alta', 'emergenza']
export const STATI: Stato[] = ['nuovo', 'in_attesa', 'assegnato', 'chiuso']
