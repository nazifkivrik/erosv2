'use client'
import { type ReactNode } from 'react'
import { Sidebar } from './sidebar'

interface DashboardLayoutProps {
  children: ReactNode
}

export function DashboardLayout({ children }: DashboardLayoutProps): JSX.Element {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="ml-[264px] flex-1">
        {children}
      </main>
    </div>
  )
}
