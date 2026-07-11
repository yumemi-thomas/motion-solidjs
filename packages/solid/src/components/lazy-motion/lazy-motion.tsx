import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal } from 'solid-js'
import { lazyMotionInjectionKey } from './context'
import type { FeatureBundle } from '@/features/dom-animation'

type FeaturesProp = FeatureBundle | Promise<FeatureBundle> | (() => Promise<FeatureBundle>)

export interface LazyMotionProps {
  children?: JSX.Element
  features: FeaturesProp
  strict?: boolean
}

/**
 * Defers loading of motion features so they can be code-split. Pass either a
 * sync `FeatureBundle`, a `Promise<FeatureBundle>`, or a thunk returning one
 * (e.g. a dynamic `import()`).
 *
 * @example
 * ```tsx
 * <LazyMotion features={() => import('motion-solidjs/features').then(r => r.domAnimation)}>
 *   <motion.div animate={{ x: 100 }} />
 * </LazyMotion>
 * ```
 */
export function LazyMotion(props: LazyMotionProps) {
  const [features, setFeatures] = createSignal<Partial<FeatureBundle>>({})
  const strict = createMemo(() => props.strict ?? false)

  // Wrap the tracked value in an object: `features` may be a Promise, and in
  // Solid 2.0 a compute that returns a Promise auto-suspends (the apply would
  // receive the *resolved* value). LazyMotion drives the async load manually
  // (setFeatures after resolution), so the raw thenable must reach the apply.
  createEffect(
    () => ({ value: props.features }),
    ({ value: nextFeatures }) => {
      if (typeof nextFeatures === 'object' && nextFeatures !== null && 'renderer' in nextFeatures) {
        setFeatures(nextFeatures)
      } else if (typeof nextFeatures === 'function') {
        nextFeatures().then((mod) => {
          setFeatures(mod)
        })
      } else if (nextFeatures instanceof Promise) {
        nextFeatures.then((mod) => {
          setFeatures(mod)
        })
      }
    },
  )

  // Solid 2.0 context-as-provider: reference the context object through a
  // capitalized binding so JSX treats it as a component, not a host element.
  const LazyMotionProvider = lazyMotionInjectionKey
  return (
    <LazyMotionProvider
      value={{
        features,
        strict,
      }}
    >
      {props.children}
    </LazyMotionProvider>
  )
}
