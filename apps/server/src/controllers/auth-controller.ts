import type { FastifyRequest, FastifyReply } from 'fastify'
import { LoginRequestSchema, SetupRequestSchema, ChangePasswordRequestSchema } from '@repo/shared-types'
import { UnauthorizedError, ValidationError } from '@/plugins/error-handler'
import type { AuthService } from '@/services/auth-service'

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  async login(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const parsed = LoginRequestSchema.safeParse(request.body)
    if (!parsed.success) {
      throw new ValidationError(parsed.error.errors.map((e) => e.message).join(', '))
    }

    try {
      const user = await this.authService.login(parsed.data)
      request.session.user = user
      return reply.send({ success: true, user })
    } catch {
      throw new UnauthorizedError('Invalid credentials')
    }
  }

  async logout(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    request.session.destroy()
    return reply.send({ success: true })
  }

  async verify(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    if (!request.session.user) {
      return reply.send({ authenticated: false })
    }
    return reply.send({ authenticated: true, user: request.session.user })
  }

  async setupStatus(_request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const admin = await this.authService.findAdmin()
    return reply.send({ isSetupComplete: !!admin })
  }

  async setup(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const parsed = SetupRequestSchema.safeParse(request.body)
    if (!parsed.success) {
      throw new ValidationError(parsed.error.errors.map((e) => e.message).join(', '))
    }

    const existingAdmin = await this.authService.findAdmin()
    if (existingAdmin) {
      return reply.status(400).send({ success: false, error: 'Setup already complete' })
    }

    const user = await this.authService.createAdmin(parsed.data)
    return reply.status(201).send({ success: true, message: 'Admin user created', user: { id: user.id, username: user.username } })
  }

  async changePassword(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const parsed = ChangePasswordRequestSchema.safeParse(request.body)
    if (!parsed.success) {
      throw new ValidationError(parsed.error.errors.map((e) => e.message).join(', '))
    }

    const userId = request.session.user?.id
    if (!userId) {
      throw new UnauthorizedError('Not authenticated')
    }

    try {
      await this.authService.changePassword({ userId, ...parsed.data })
      return reply.send({ success: true })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Password change failed'
      return reply.status(400).send({ success: false, error: message })
    }
  }
}