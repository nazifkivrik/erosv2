'use client'
import { type ReactNode } from 'react'
import { AuthLayout } from '@/components/layout/auth-layout'

export default function AuthLayoutGroup({ children }: { children: ReactNode }): JSX.Element {
  return <AuthLayout>{children}</AuthLayout>
}
