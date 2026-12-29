export class ServiceError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ServiceError'
  }
}

export class PermissionError extends ServiceError {
  constructor(action: string) {
    super(`You do not have permission to ${action}.`)
    this.name = 'PermissionError'
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return 'Something went wrong. Please try again.'
}
