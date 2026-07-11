import { render, waitFor } from '@solidjs/testing-library'
import { createEffect, createSignal, Errored, flush, untrack } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'
import { domAnimation } from '@/features'
import { LazyMotion } from '@/components/lazy-motion/lazy-motion'
import { injectLazyMotionContext } from '@/components/lazy-motion/context'
// Eager import on purpose: the strict-mode invariant fires only for full
// `motion` components (which carry a renderer), not the lazy `m` ones.
import { motion } from '@/components/motion-max'

describe('LazyMotion', () => {
  it('provides synchronously loaded features to descendants', () => {
    let hasRenderer = false

    function Consumer() {
      const context = injectLazyMotionContext()
      createEffect(
        () => Boolean(context.features().renderer),
        (value) => {
          hasRenderer = value
        },
      )
      return null
    }

    render(() => (
      <LazyMotion features={domAnimation}>
        <Consumer />
      </LazyMotion>
    ))

    flush()
    expect(hasRenderer).toBe(true)
  })

  it('provides strict mode', () => {
    let strict = false

    function Consumer() {
      const context = injectLazyMotionContext()
      strict = untrack(() => context.strict())
      return null
    }

    render(() => (
      <LazyMotion features={domAnimation} strict>
        <Consumer />
      </LazyMotion>
    ))

    expect(strict).toBe(true)
  })

  it('loads async feature functions', async () => {
    let hasRenderer = false

    function Consumer() {
      const context = injectLazyMotionContext()
      createEffect(
        () => Boolean(context.features().renderer),
        (value) => {
          hasRenderer = value
        },
      )
      return null
    }

    render(() => (
      <LazyMotion features={() => Promise.resolve(domAnimation)}>
        <Consumer />
      </LazyMotion>
    ))

    await waitFor(() => expect(hasRenderer).toBe(true))
  })

  it('loads the initial async feature function once', async () => {
    const first = vi.fn(() => Promise.resolve(domAnimation))
    const second = vi.fn(() => Promise.resolve(domAnimation))
    const [features, setFeatures] = createSignal({ value: first })

    render(() => <LazyMotion features={features().value} />)
    await waitFor(() => expect(first).toHaveBeenCalledTimes(1))

    setFeatures({ value: second })
    flush()
    await Promise.resolve()

    expect(first).toHaveBeenCalledTimes(1)
    expect(second).not.toHaveBeenCalled()
  })

  // Ported from motion/react: packages/framer-motion/src/motion/__tests__/
  // lazy.test.tsx "Throws in strict mode". The port implements this as a
  // dev-only invariant in src/core/create-motion.ts: a full `motion`
  // component (options.renderer set) rendered under `<LazyMotion strict>`
  // must throw, because bundling the eager renderer defeats LazyMotion's
  // tree shaking. React surfaces it as a rejected animation promise; Solid
  // throws during component setup — caught here with an <Errored> boundary
  // so the intentional error doesn't halt the reactive system (which the
  // global diagnostics guard would flag as REACTIVITY_HALTED).
  it('rendering a full motion component inside strict LazyMotion throws', () => {
    let caught: unknown
    render(() => (
      <Errored
        fallback={(err) => {
          caught = err()
          return null
        }}
      >
        <LazyMotion features={domAnimation} strict>
          <motion.div animate={{ x: 20 }} transition={{ duration: 0.01 }} />
        </LazyMotion>
      </Errored>
    ))

    flush()
    if (!(caught instanceof Error)) throw new Error('Expected LazyMotion to throw')
    expect(caught.message).toMatch(/LazyMotion/)
  })
})
