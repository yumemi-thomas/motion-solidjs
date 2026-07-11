import { createEffect, createSignal, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'
import type { ViewportOptions } from '@/features/gestures/in-view'
import { inView } from 'motion'
import {
  type MaybeAccessor,
  type MaybeElementAccessor,
  resolveAccessor,
  resolveElement,
} from '@/types'

export interface CreateInViewOptions extends Omit<ViewportOptions, 'root'> {
  root?: MaybeAccessor<Element | Document>
  /**
   * Seed value returned before IntersectionObserver fires for the first
   * time. Mirrors upstream `useInView`'s `initial` option — useful when
   * you want a "visible by default until proven otherwise" mount-time
   * behavior.
   * @default false
   */
  initial?: boolean
}

/**
 * Reactive boolean tracking whether the referenced element is in view via
 * IntersectionObserver. Re-evaluates when `domRef` or `options` change.
 *
 * @example
 * ```tsx
 * let ref: HTMLDivElement | undefined
 * const isInView = createInView(() => ref, { once: true, amount: 0.5 })
 *
 * return (
 *   <motion.div
 *     ref={ref}
 *     animate={{ opacity: isInView() ? 1 : 0 }}
 *   />
 * )
 * ```
 */
export function createInView(
  domRef: MaybeElementAccessor,
  options?: MaybeAccessor<CreateInViewOptions>,
): Accessor<boolean> {
  // Seed from `initial` (resolved once at construction — there's no
  // re-seeding mid-life).
  const initialOptions = untrack(() => resolveAccessor(options)) ?? {}
  const [isInView, setIsInView] = createSignal(initialOptions.initial ?? false)

  // Split effect (Solid 2.0): the compute phase performs the reactive reads
  // (`options`, the `domRef` element accessor, the `root` accessor, and the
  // `isInView()` short-circuit), and the apply phase owns the Intersection
  // Observer subscription. `setIsInView` is only ever called from the observer
  // callback (outside any tracked scope), so the write is allowed.
  createEffect(
    () => {
      const realOptions: CreateInViewOptions = resolveAccessor(options) ?? {}
      const el = resolveElement(domRef)
      const root = realOptions.root ? resolveAccessor(realOptions.root) : undefined
      return { realOptions, once: realOptions.once, el, root, alreadyInView: isInView() }
    },
    ({ realOptions, once, el, root, alreadyInView }) => {
      if (!el || (once && alreadyInView)) {
        return undefined
      }
      const onEnter = () => {
        setIsInView(true)
        return once
          ? undefined
          : () => {
              setIsInView(false)
            }
      }
      return inView(el, onEnter, { ...realOptions, root })
    },
  )

  return isInView
}
