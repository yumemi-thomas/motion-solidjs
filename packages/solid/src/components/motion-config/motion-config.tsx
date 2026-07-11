import type { JSX } from '@solidjs/web'
import { createMemo } from 'solid-js'
import { resolveTransition } from 'motion-dom'
import { createMotionConfig, defaultConfig, motionConfigInjectionKey } from './context'
import type { MotionConfigProps } from './types'

export interface SolidMotionConfigProps extends MotionConfigProps {
  children?: JSX.Element
  reducedMotion?: 'user' | 'never' | 'always'
}

/**
 * Provides shared motion configuration (default transition, reduced-motion
 * preference, CSP nonce, pan/drag point transform) to descendant motion
 * components. Nests: child scopes shallow-merge into the parent.
 *
 * @example
 * ```tsx
 * <MotionConfig
 *   transition={{ duration: 0.3, ease: 'easeOut' }}
 *   reducedMotion="user"
 * >
 *   <App />
 * </MotionConfig>
 * ```
 */
export default function MotionConfig(props: SolidMotionConfigProps) {
  const parentConfig = createMotionConfig()

  const config = createMemo(() => ({
    // `transition.inherit: true` shallow-merges with the parent transition
    // (child keys win); resolveTransition handles that and strips `inherit`.
    transition:
      resolveTransition(props.transition, parentConfig().transition) ?? parentConfig().transition,
    reducedMotion: props.reducedMotion ?? defaultConfig.reducedMotion,
    nonce: props.nonce ?? parentConfig().nonce,
    isStatic: props.isStatic ?? parentConfig().isStatic,
    skipAnimations: props.skipAnimations ?? parentConfig().skipAnimations,
    // Inherit parent's transformPagePoint unless overridden. Consumed by
    // pan/drag via visualElement.getTransformPagePoint().
    transformPagePoint: props.transformPagePoint ?? parentConfig().transformPagePoint,
  }))

  // Solid 2.0 context-as-provider: reference the context object through a
  // capitalized binding so JSX treats it as a component, not a host element.
  const MotionConfigProvider = motionConfigInjectionKey
  return <MotionConfigProvider value={config}>{props.children}</MotionConfigProvider>
}
