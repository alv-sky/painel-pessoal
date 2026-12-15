import type { ZodType } from 'zod'
import type { Api, ChangeScope } from '@shared/contract'

export type Group = Exclude<keyof Api, 'onChanged'>

/**
 * One IPC method: the zod schema of its argument list, what it changes, and the implementation.
 * Typed from the contract, so a handler that takes or returns the wrong thing does not compile.
 */
export type Handler<F> = F extends (...args: infer A) => Promise<infer R>
  ? {
      args: ZodType<A>
      /** Scopes sent with CHANGED_EVENT after the call succeeds. */
      changes?: readonly ChangeScope[] | ((result: R) => readonly ChangeScope[])
      run: (...args: A) => R | Promise<R>
    }
  : never

export type GroupHandlers<G extends Group> = { [M in keyof Api[G]]: Handler<Api[G][M]> }
export type ApiHandlers = { [G in Group]: GroupHandlers<G> }
