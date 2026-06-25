import { useBeforeUnload, useBlocker } from 'react-router-dom'

/**
 * Blocca la navigazione (sia intra-app che refresh/chiusura tab)
 * quando `isDirty` è true.
 * Mostra un dialog nativo del browser per il refresh/chiusura.
 * Mostra un confirm() per la navigazione intra-app.
 */
export function useUnsavedChanges(isDirty: boolean) {
  // Blocca refresh/chiusura tab
  useBeforeUnload(
    (event) => {
      if (isDirty) {
        event.preventDefault()
      }
    },
    { capture: true }
  )

  // Blocca navigazione intra-app
  useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && currentLocation.pathname !== nextLocation.pathname
        ? !window.confirm('Hai modifiche non salvate. Sei sicuro di voler uscire?')
        : false
  )
}
