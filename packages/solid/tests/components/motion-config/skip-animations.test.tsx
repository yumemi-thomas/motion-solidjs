// Ported from motion/react: packages/framer-motion/src/components/MotionConfig/
// __tests__/index.test.tsx "skipAnimations" describe. The config rides
// motion-dom's `VisualElementOptions.skipAnimations`, applied at VisualElement
// construction — so animations inside the tree jump to their targets while
// trees outside keep animating.
import { cleanup, render } from '@solidjs/testing-library'
import { motionValue } from 'motion-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { MotionConfig, motion } from '@/components'
import { delay } from '#tests/utils'

afterEach(() => cleanup())

describe('MotionConfig skipAnimations', () => {
  it('makes all animations complete instantly', async () => {
    const x = motionValue(0)
    const opacity = motionValue(0)

    render(() => (
      <MotionConfig skipAnimations>
        <motion.div
          animate={{ opacity: 1, x: 100 }}
          transition={{ duration: 2 }}
          style={{ x, opacity }}
        />
      </MotionConfig>
    ))

    await delay(50)
    // Both transform and non-transform values complete instantly.
    expect(x.get()).toBe(100)
    expect(opacity.get()).toBe(1)
  })

  it('skipAnimations={false} does not skip animations', async () => {
    const x = motionValue(0)
    const opacity = motionValue(0)

    render(() => (
      <MotionConfig skipAnimations={false}>
        <motion.div
          animate={{ opacity: 1, x: 100 }}
          transition={{ duration: 2 }}
          style={{ x, opacity }}
        />
      </MotionConfig>
    ))

    await delay(50)
    // Still mid-animation (2s duration) — not at final values yet.
    expect(x.get()).not.toBe(100)
    expect(opacity.get()).not.toBe(1)
  })

  it('is scoped to the component tree', async () => {
    const x1 = motionValue(0)
    const opacity1 = motionValue(0)
    const x2 = motionValue(0)
    const opacity2 = motionValue(0)

    render(() => (
      <>
        <MotionConfig skipAnimations>
          <motion.div
            animate={{ opacity: 1, x: 100 }}
            transition={{ duration: 2 }}
            style={{ x: x1, opacity: opacity1 }}
          />
        </MotionConfig>
        <motion.div
          animate={{ opacity: 1, x: 100 }}
          transition={{ duration: 2 }}
          style={{ x: x2, opacity: opacity2 }}
        />
      </>
    ))

    await delay(50)
    // Inside the config: instant. Outside: still animating.
    expect(x1.get()).toBe(100)
    expect(opacity1.get()).toBe(1)
    expect(x2.get()).not.toBe(100)
    expect(opacity2.get()).not.toBe(1)
  })
})
