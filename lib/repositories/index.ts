import type { Repositories } from './interfaces'
import { mockRepositories } from './mock'

/**
 * Single swap point for the data layer.
 *
 * Today this exposes mock adapters. A later phase replaces this assignment with
 * Prisma-backed adapters implementing the same `Repositories` contract — no
 * service or component changes required.
 */
export const repositories: Repositories = mockRepositories

export type { Repositories } from './interfaces'
