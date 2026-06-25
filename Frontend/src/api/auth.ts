import client from './client'
import type { LoginRequest, RegisterRequest, TokenResponse, Amministratore } from '@/types'

export async function login(data: LoginRequest): Promise<TokenResponse> {
  const response = await client.post<TokenResponse>('/auth/login', data)
  return response.data
}

export async function register(data: RegisterRequest): Promise<Amministratore> {
  const response = await client.post<Amministratore>('/auth/register', data)
  return response.data
}

export async function forgotPassword(email: string): Promise<void> {
  await client.post('/auth/forgot-password', { email })
}

export async function resetPassword(token: string, nuova_password: string): Promise<void> {
  await client.post('/auth/reset-password', { token, nuova_password })
}
