import type { FastifyRequest, FastifyReply } from 'fastify'
import type { UserService } from '@/services/user-service'
import { ValidationError } from '@/plugins/error-handler'

export class UserController {
  constructor(private readonly userService: UserService) {}

  async getSetupStatus(_request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const isSetupComplete = await this.userService.isSetupComplete()
    return reply.send({ isSetupComplete })
  }

  async setup(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { username, password, email } = request.body as {
      username: string
      password: string
      email?: string
    }

    const isSetupComplete = await this.userService.isSetupComplete()
    if (isSetupComplete) {
      throw new ValidationError('Setup already completed')
    }

    const user = await this.userService.create({ username, password, email, role: 'admin' })
    return reply.send({
      success: true,
      message: 'Admin user created',
      user: { id: user.id, username: user.username },
    })
  }

  async list(_request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const users = await this.userService.findAll()
    return reply.send({ success: true, data: users })
  }

  async getProfile(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const userId = request.session.user!.id
    const user = await this.userService.findById(userId)
    return reply.send({ success: true, data: user })
  }

  async changePassword(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { newPassword } = request.body as { newPassword: string }
    const userId = request.session.user!.id

    await this.userService.changePassword(userId, newPassword)
    return reply.send({ success: true, message: 'Password changed' })
  }
}