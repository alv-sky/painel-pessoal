/** An error whose message is a short pt-BR sentence that can be shown to the user as is. */
export class UserError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UserError'
  }
}

export function fail(message: string): never {
  throw new UserError(message)
}
