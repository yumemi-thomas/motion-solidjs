import type { MotionNodeOptions } from 'motion-dom'

import type { PresenceContext } from '@/components/animate-presence/presence'
import type { Options } from '@/types'
import type { MotionStyleRecord } from './motion-attrs-style'

/**
 * Options after internal resolution. The userland `style` prop is the strict
 * Solid-faithful `MotionStyleProps`; `cleanStylePropForMotionDom` filters it
 * and camelCases its keys for motion-dom, so resolved options carry a loose
 * string record instead.
 */
export type ResolvedOptions = Omit<Options, 'style'> & { style?: MotionStyleRecord }

export type MotionDomOptions = ResolvedOptions & {
  presenceContext?: PresenceContext
}

/**
 * Final stage of the prop pipeline (after `resolveMotionProps`): what the
 * VisualElement receives. Strips the two keys whose Solid shapes diverge
 * from motion-dom's React-flavored types — `dragConstraints` may be an
 * accessor here (the drag feature resolves it itself) and `viewport` is the
 * Solid-typed options object (the in-view feature reads it off the handle).
 */
export function resolveMotionDomProps(options: MotionDomOptions): MotionNodeOptions {
  const { dragConstraints, viewport, ...props } = options
  return props
}
