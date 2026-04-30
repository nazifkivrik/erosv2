import { eq } from 'drizzle-orm'
import bcrypt from 'bcryptjs'
const { compare, hash } = bcrypt
import type { DbType } from '@repo/database'
import { users } from '@repo/database'
import type { SessionUser } from '@repo/shared-types'

export class AuthService {
  constructor(private readonly db: DbType) {}

  async login({ username, password }: { username: string; password: string }): Promise<SessionUser> {
    const [user] = await this.db.select().from(users).where(eq(users.username, username)).limit(1)

    if (!user) {
      throw new Error('Invalid credentials')
    }

    const isValid = await compare(password, user.passwordHash)
    if (!isValid) {
      throw new Error('Invalid credentials')
    }

    if (!user.isActive) {
      throw new Error('Account is disabled')
    }

    return {
      id: user.id,
      username: user.username,
      role: user.role,
      isActive: user.isActive,
    }
  }

  async hashPassword(password: string): Promise<string> {
    return hash(password, 10)
  }

  async findAdmin(): Promise<{ id: number; username: string; role: string } | null> {
    const [admin] = await this.db.select().from(users).where(eq(users.role, 'admin')).limit(1)
    return admin ?? null
  }

  async createAdmin({ username, password, email }: { username: string; password: string; email?: string }): Promise<{ id: number; username: string; role: string }> {
    const passwordHash = await hash(password, 10)
    const [user] = await this.db.insert(users).values({
      username,
      passwordHash,
      email: email ?? null,
      role: 'admin',
      isActive: true,
    }).returning()
    if (!user) {
      throw new Error('Failed to create admin user')
    }
    return { id: user.id, username: user.username, role: user.role }
  }

  async changePassword({ userId, currentPassword, newPassword }: { userId: number; currentPassword: string; newPassword: string }): Promise<void> {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1)
    if (!user) {
      throw new Error('User not found')
    }

    const isValid = await compare(currentPassword, user.passwordHash)
    if (!isValid) {
      throw new Error('Current password is incorrect')
    }

    const newPasswordHash = await hash(newPassword, 10)
    await this.db.update(users).set({ passwordHash: newPasswordHash }).where(eq(users.id, userId))
  }
}