import client from './client'
import type { Amministratore, AmministratoreUpdate, PasswordChange } from '@/types'

export async function getMe(): Promise<Amministratore> {
  const response = await client.get<Amministratore>('/api/v1/me')
  return response.data
}

export async function updateMe(
  data: AmministratoreUpdate
): Promise<Amministratore> {
  const response = await client.put<Amministratore>('/api/v1/me', data)
  return response.data
}

export async function changePassword(data: PasswordChange): Promise<void> {
  await client.post('/api/v1/me/password', data)
}

export async function completeOnboarding(): Promise<Amministratore> {
  const response = await client.post<Amministratore>('/api/v1/me/onboarding-complete')
  return response.data
}
