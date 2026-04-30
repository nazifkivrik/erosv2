import type { Metadata } from 'next'
import './globals.css'
import { QueryProvider } from '@/providers/query-provider'
import { AppToaster } from '@/providers/toaster'

export const metadata: Metadata = {
  title: 'Eros',
  description: 'Content automation platform',
}

export default function RootLayout({ children }: { children: React.ReactNode }): JSX.Element {
  return (
    <html lang="en" className="dark">
      <body>
        <QueryProvider>
          <AppToaster />
          {children}
        </QueryProvider>
      </body>
    </html>
  )
}
