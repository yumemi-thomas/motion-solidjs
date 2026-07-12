import { isVariantLabel } from 'motion-dom'

import type { PresenceContext } from '@/components/animate-presence/presence'
import type { MotionStateContext } from '@/types'
import type { ResolvedOptions } from './motion-dom-props'

type MotionOptionsWithPresence = ResolvedOptions & {
  presenceContext?: PresenceContext
}

export interface VariantContextParent {
  context: MotionStateContext
}

/** Resolve inherited variant labels through the motion-node parent seam. */
export function createVariantContext(
  getOptions: () => MotionOptionsWithPresence,
  getParent: () => VariantContextParent | undefined,
): MotionStateContext {
  return new Proxy<MotionStateContext>(
    {},
    {
      get(_target, prop: keyof MotionStateContext) {
        const options = getOptions()
        const value = options[prop]
        if (isVariantLabel(value) || (prop === 'initial' && value === false)) {
          return value
        }
        return getParent()?.context[prop]
      },
    },
  )
}
