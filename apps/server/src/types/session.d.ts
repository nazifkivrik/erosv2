import 'fastify'
import '@fastify/session'

declare module 'fastify' {
  interface Session {
    user?: {
      id: number
      username: string
      role: string
      isActive: boolean
    }
  }
}
