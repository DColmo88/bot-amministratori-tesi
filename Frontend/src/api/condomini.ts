import client from './client'
import type {
  Condominio, CondominioCreate, CondominioUpdate, CondominioExtraction,
  CondominioBulkPreviewResponse, BulkConfirmResponse,
} from '@/types'

export async function getCondomini(): Promise<Condominio[]> {
  const response = await client.get<Condominio[]>('/api/v1/condomini')
  return response.data
}

export async function getCondominio(id: string): Promise<Condominio> {
  const response = await client.get<Condominio>(`/api/v1/condomini/${id}`)
  return response.data
}

export async function createCondominio(
  data: CondominioCreate
): Promise<Condominio> {
  const response = await client.post<Condominio>('/api/v1/condomini', data)
  return response.data
}

export async function updateCondominio(
  id: string,
  data: CondominioUpdate
): Promise<Condominio> {
  const response = await client.put<Condominio>(`/api/v1/condomini/${id}`, data)
  return response.data
}

export async function deleteCondominio(id: string): Promise<void> {
  await client.delete(`/api/v1/condomini/${id}`)
}

export async function extractFromDocument(
  file: File
): Promise<CondominioExtraction> {
  const formData = new FormData()
  formData.append('file', file)
  const response = await client.post<CondominioExtraction>(
    '/api/v1/condomini/extract-from-document',
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60_000,
    }
  )
  return response.data
}

export async function downloadCondominiTemplate(): Promise<void> {
  const response = await client.get('/api/v1/condomini/template', {
    responseType: 'blob',
  })
  const url = URL.createObjectURL(new Blob([response.data]))
  const a = document.createElement('a')
  a.href = url
  a.download = 'template_condomini.xlsx'
  a.click()
  URL.revokeObjectURL(url)
}

export async function bulkImportCondominiPreview(
  file: File
): Promise<CondominioBulkPreviewResponse> {
  const formData = new FormData()
  formData.append('file', file)
  const response = await client.post<CondominioBulkPreviewResponse>(
    '/api/v1/condomini/bulk-import/preview',
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  )
  return response.data
}

export async function bulkImportCondominiConfirm(
  righe: CondominioCreate[]
): Promise<BulkConfirmResponse> {
  const response = await client.post<BulkConfirmResponse>(
    '/api/v1/condomini/bulk-import/confirm',
    { righe }
  )
  return response.data
}
