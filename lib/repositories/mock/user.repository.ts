import type { User, UUID } from '@/lib/types'
import type { UserRepository } from '../interfaces'
import { readTable } from './database'
import { normalize, simulateLatency } from './helpers'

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
}
