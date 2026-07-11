import type { JSX } from '@solidjs/web'
import { createMemo, createSignal, onSettled, untrack } from 'solid-js'
import { lazyMotionInjectionKey } from './context'
import type { FeatureBundle } from '@/features/dom-animation'

export type LazyFeatureBundle = () => Promise<FeatureBundle>

export interface LazyMotionProps {
  children?: JSX.Element
  features: FeatureBundle | LazyFeatureBundle
  strict?: boolean
}

/**
 * Defers loading of motion features so they can be code-split. Pass either a
 * sync `FeatureBundle` or a thunk returning one (e.g. a dynamic `import()`).
 *
 * @example
 * ```tsx
 * <LazyMotion features={() => import('./features').then(r => r.domAnimation)}>
 *   <m.div animate={{ x: 100 }} />
 * </LazyMotion>
 * ```
 */
export function LazyMotion(props: LazyMotionProps) {
  // Match framer-motion 12.42: the source is captured once. A synchronous
  // bundle is available to descendants immediately; an async loader runs
  // once after mount and publishes its result when it resolves.
  const source = untrack(() => props.features)
  const isLazy = typeof source === 'function'
  const [features, setFeatures] = createSignal<Partial<FeatureBundle>>(isLazy ? {} : source)
  const strict = createMemo(() => props.strict ?? false)

  onSettled(() => {
    if (!isLazy) return
    source().then((bundle) => {
      setFeatures(bundle)
    })
  })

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
