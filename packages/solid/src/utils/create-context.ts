import { setContext } from '@solidjs/signals'
import { createContext as createSolidContext, getOwner, useContext } from 'solid-js'
import type { Context } from 'solid-js'
import { isServer } from '@solidjs/web'

const missingContext = Symbol('missing context')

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
  const solidContext = createSolidContext<ContextValue | typeof missingContext>(missingContext, {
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
    // The private sentinel makes a missing provider a value-level branch
    // instead of an exception. This works identically in Solid's client and
    // server builds and keeps exception inspection out of every consumer.
    const injected = useContext(solidContext)
    const context = injected === missingContext ? fallback : injected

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
  // `setContext` drives the client signals engine. Guarding the owner avoids
  // using exceptions as control flow when called outside a reactive root.
  const provideContext = (contextValue: ContextValue) => {
    if (isServer) {
      provideContextOnServerOwner(solidContext.id, contextValue)
      return contextValue
    }
    const owner = getOwner()
    if (owner) {
      setContext(solidContext, contextValue, owner)
    }
    return contextValue
  }

  return [injectContext, provideContext, solidContext as Context<ContextValue>] as const
}
