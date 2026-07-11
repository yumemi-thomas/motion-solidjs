import { setContext } from '@solidjs/signals'
import { createContext as createSolidContext, getOwner, useContext } from 'solid-js'
import { isServer } from '@solidjs/web'

/**
 * True for the two diagnostics Solid throws when a context can't be read/written
 * in the current scope: no provider mounted, or no owner. Matched by class name
 * rather than `instanceof` because the client (signals engine) and SSR (server)
 * builds ship distinct error classes, and a library is isomorphic across both.
 */
function isMissingContextError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.constructor.name === 'ContextNotFoundError' ||
      error.constructor.name === 'NoOwnerError')
  )
}

/**
 * SSR-only imperative provide. The client signals-engine `setContext` is a
 * no-op under SSR (no signals owner), so write the server owner's context map
 * directly — solid-js's server build stores context in `owner._context` keyed
 * by the context id, which is exactly what its build-aware `useContext` reads.
 * Reflect access avoids a type assertion on the internal owner shape.
 */
function provideContextOnServerOwner(id: symbol, value: unknown): void {
  const owner = getOwner()
  if (!owner) return
  const existing = Reflect.get(owner, '_context')
  const base = typeof existing === 'object' && existing !== null ? existing : {}
  Reflect.set(owner, '_context', { ...base, [id]: value })
}

/**
 * @param providerComponentName - The name(s) of the component(s) providing the context.
 *
 * There are situations where context can come from multiple components. In such cases, you might need to give an array of component names to provide your context, instead of just a single string.
 *
 * @param contextName The description for injection key symbol.
 */
export function createContext<ContextValue>(
  providerComponentName: string | string[],
  contextName?: string,
) {
  const symbolDescription =
    typeof providerComponentName === 'string' && !contextName
      ? `${providerComponentName}Context`
      : contextName

  // Solid 2.0: the context object doubles as its own provider component
  // (`<Context value={…}>`), and carries `{ id, defaultValue }` so it can also
  // drive the owner-targeted `setContext` primitive. Created default-less so a
  // missing provider is observable (handled per-call below).
  const solidContext = createSolidContext<ContextValue>(undefined, {
    name: symbolDescription,
  })

  /**
   * @param fallback The context value to return if the injection fails.
   *
   * @throws When context injection failed and no fallback is specified.
   * This happens when the component injecting the context is not a child of the root component providing the context.
   */
  const injectContext = <T extends ContextValue | null | undefined = ContextValue>(
    fallback?: T,
  ): T extends null ? ContextValue | null : ContextValue => {
    let context: ContextValue | null | undefined
    try {
      // `useContext` is build-aware (client signals engine vs SSR server), and
      // throws when no provider is mounted (no default) — translated here into
      // the fallback / descriptive error.
      context = useContext(solidContext)
    } catch (error) {
      if (!isMissingContextError(error)) throw error
      context = fallback
    }

    if (context === undefined) {
      throw new Error(
        `Context \`${symbolDescription}\` not found. Component must be used within ${
          Array.isArray(providerComponentName)
            ? `one of the following components: ${providerComponentName.join(', ')}`
            : `\`${providerComponentName}\``
        }`,
      )
    }
    return context
  }

  // Imperative, owner-scoped provide (no JSX nesting): sets the value on the
  // current owner so descendants created under it inherit it. Mirrors what the
  // `<solidContext value={…}>` provider does, for call sites like
  // `provideMotion(state)` inside `createMotion`.
  //
  // `setContext` drives the client signals engine. Under SSR (renderToString)
  // that engine has no active owner, so it throws — there, context propagates
  // through the JSX provider component instead and the imperative call is a
  // no-op.
  const provideContext = (contextValue: ContextValue) => {
    if (isServer) {
      provideContextOnServerOwner(solidContext.id, contextValue)
      return contextValue
    }
    try {
      setContext(solidContext, contextValue)
    } catch (error) {
      if (!isMissingContextError(error)) throw error
    }
    return contextValue
  }

  return [injectContext, provideContext, solidContext] as const
}
