import type { User, UUID } from '@/lib/types'
import type { UserRepository } from '../interfaces'
import { readTable, writeTable } from './database'
import { NotFoundError, normalize, simulateLatency } from './helpers'

export class MockUserRepository implements UserRepository {
  async findAll(): Promise<User[]> {
    await simulateLatency()
    return readTable<User>('users')
  }

  async findById(id: UUID): Promise<User | null> {
    await simulateLatency()
    return readTable<User>('users').find((user) => user.id === id) ?? null
  }

  async findByEmail(email: string): Promise<User | null> {
    await simulateLatency()
    const target = normalize(email)
    return readTable<User>('users').find((user) => normalize(user.email) === target) ?? null
  }

  async create(data: User): Promise<User> {
    await simulateLatency()
    const rows = readTable<User>('users')
    if (rows.some((user) => normalize(user.email) === normalize(data.email))) {
      throw new Error('A user with this email address already exists.')
    }
    writeTable('users', [data, ...rows])
    return data
  }

  async update(id: UUID, data: Partial<Omit<User, 'id' | 'createdAt'>>): Promise<User> {
    await simulateLatency()
    const rows = readTable<User>('users')
    const index = rows.findIndex((user) => user.id === id)
    if (index === -1) throw new NotFoundError('User', id)
    const current = rows[index]
    if (typeof data.email === 'string') {
      const nextEmail = normalize(data.email)
      if (rows.some((user) => user.id !== id && normalize(user.email) === nextEmail)) {
        throw new Error('A user with this email address already exists.')
      }
    }
    const updated: User = { ...current, ...data, id: current.id, createdAt: current.createdAt }
    writeTable(
      'users',
      rows.map((user) => (user.id === id ? updated : user)),
    )
    return updated
  }
}
