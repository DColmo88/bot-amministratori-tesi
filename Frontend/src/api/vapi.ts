import client from './client'
import type { VapiConfig, VapiConfigUpdate } from '@/types'

export async function getVapiConfig(): Promise<VapiConfig> {
  const response = await client.get<VapiConfig>('/api/v1/vapi/config')
  return response.data
}

export async function updateVapiConfig(data: VapiConfigUpdate): Promise<VapiConfig> {
  const response = await client.put<VapiConfig>('/api/v1/vapi/config', data)
  return response.data
}

export async function syncVapiAssistant(): Promise<{ status: string; message: string }> {
  const response = await client.post<{ status: string; message: string }>('/api/v1/vapi/sync')
  return response.data
}
