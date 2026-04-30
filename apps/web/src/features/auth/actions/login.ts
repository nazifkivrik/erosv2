'use server'

import { api } from '@/lib/api-client'
import type { LoginResponse } from '@repo/shared-types'
import { redirect } from 'next/navigation'

export async function login(
  _prevState: { error?: string },
  formData: FormData
): Promise<{ error?: string }> {
  const username = formData.get('username') as string
  const password = formData.get('password') as string

  let response: LoginResponse | undefined
  try {
    response = await api.post<LoginResponse>('/api/auth/login', { username, password })
  } catch {
    return { error: 'Login failed' }
  }

  if (response?.success) {
    redirect('/')
  }

  return { error: 'Invalid credentials' }
}
