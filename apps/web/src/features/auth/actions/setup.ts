'use server'

import { api } from '@/lib/api-client'
import { redirect } from 'next/navigation'

export async function setup(
  _prevState: { error?: string; success?: string },
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const username = formData.get('username') as string
  const password = formData.get('password') as string

  const response = await api.post<{ success: boolean; message: string }>('/api/auth/setup', { username, password })

  if (response.success) {
    redirect('/login')
  }

  return { error: response.message ?? 'Setup failed' }
}
