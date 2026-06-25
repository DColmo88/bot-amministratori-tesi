import { create } from 'zustand'
import type { Amministratore } from '@/types'

interface AuthState {
  token: string | null
  user: Amministratore | null
  setToken: (token: string) => void
  setUser: (user: Amministratore) => void
  logout: () => void
  isAuthenticated: () => boolean
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: localStorage.getItem('token'),
  user: null,

  setToken: (token: string) => {
    localStorage.setItem('token', token)
    set({ token })
  },

  setUser: (user: Amministratore) => {
    set({ user })
  },

  logout: () => {
    localStorage.removeItem('token')
    set({ token: null, user: null })
  },

  isAuthenticated: () => !!get().token,
}))
