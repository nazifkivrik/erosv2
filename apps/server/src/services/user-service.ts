import bcrypt from 'bcryptjs'
const { hash } = bcrypt
import type { UserRepository } from '@/repositories/user-repository'
import { NotFoundError } from '@/plugins/error-handler'
import type { User } from '@repo/database'

export class UserService {
  constructor(private readonly userRepo: UserRepository) {}

  async findById(id: number): Promise<User> {
    const user = await this.userRepo.findById(id)
    if (!user) throw new NotFoundError('User', id)
    return user
  }

  async findAll(): Promise<User[]> {
    return this.userRepo.findAll()
  }

  async create({
    username,
    password,
    email,
    role,
  }: {
    username: string
    password: string
    email?: string
    role?: string
  }): Promise<User> {
    const passwordHash = await hash(password, 10)
    return this.userRepo.create({
      username,
      passwordHash,
      email: email || null,
      role: (role || 'user') as 'admin' | 'user',
    })
  }

  async update(
    id: number,
    data: { email?: string; role?: string; isActive?: boolean },
  ): Promise<User | undefined> {
    return this.userRepo.update(id, data as any)
  }

  async changePassword(id: number, newPassword: string): Promise<void> {
    const passwordHash = await hash(newPassword, 10)
    await this.userRepo.update(id, { passwordHash })
  }

  async isSetupComplete(): Promise<boolean> {
    return this.userRepo.hasAdmin()
  }
}