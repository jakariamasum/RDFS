import type { AppSettings } from '@/lib/types'
import type { SettingsRepository } from '../interfaces'
import { readTable, writeTable } from './database'
import { simulateLatency } from './helpers'

const COLLECTION = 'settings' as const

export class MockSettingsRepository implements SettingsRepository {
  async get(): Promise<AppSettings | null> {
    await simulateLatency()
    return readTable<AppSettings>(COLLECTION)[0] ?? null
  }

  async save(settings: AppSettings): Promise<AppSettings> {
    await simulateLatency()
    writeTable(COLLECTION, [settings])
    return settings
  }
}
