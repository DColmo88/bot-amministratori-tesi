import { useEffect } from 'react'
import { useUiStore } from '@/stores/uiStore'

export function useKeyboardShortcuts() {
  const { toggleCommandPalette } = useUiStore()

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        toggleCommandPalette()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [toggleCommandPalette])
}
