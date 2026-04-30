'use client'
import { type ReactNode, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { api } from '@/lib/api-client'
import { DashboardLayout } from '@/components/layout/dashboard-layout'

export default function DashboardLayoutGroup({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [checked, setChecked] = useState(false)
  const [isSetup, setIsSetup] = useState(true)

  useEffect(() => {
    async function check() {
      try {
        // Check setup status first
        const setupRes = await api.get<{ isSetupComplete: boolean }>('/api/setup/status')
        if (!setupRes.isSetupComplete) {
          setIsSetup(false)
          router.replace('/setup')
          return
        }

        // Check auth
        const authRes = await api.get<{ authenticated: boolean }>('/api/auth/verify')
        if (!authRes.authenticated) {
          router.replace('/login')
          return
        }
      } catch {
        router.replace('/login')
        return
      }
      setChecked(true)
    }
    check()
  }, [router])

  if (!isSetup || !checked) {
    return null
  }

  return <DashboardLayout>{children}</DashboardLayout>
}