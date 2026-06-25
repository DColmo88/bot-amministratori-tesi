import { useMemo } from 'react'
import { useConversazioni } from './useConversazioni'
import type { Conversazione } from '@/types'

const SEEN_KEY = 'seen-emergency-ids'

function getSeenIds(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')
  } catch {
    return []
  }
}

export function markEmergencyRead(id: string) {
  const seen = getSeenIds()
  if (!seen.includes(id)) {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, id]))
  }
}

export function markAllEmergenciesRead(ids: string[]) {
  const seen = getSeenIds()
  const merged = Array.from(new Set([...seen, ...ids]))
  localStorage.setItem(SEEN_KEY, JSON.stringify(merged))
}

export function useNotifications() {
  const { data } = useConversazioni({
    urgenza: 'emergenza',
    stato: 'nuovo',
    page_size: 20,
  })

  const unread = useMemo((): Conversazione[] => {
    if (!data?.items) return []
    const seen = getSeenIds()
    return data.items.filter((c) => !seen.includes(c.id))
  }, [data])

  return { unread, count: unread.length }
}
