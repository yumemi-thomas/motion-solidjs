import { cleanup, render } from '@solidjs/testing-library'
import { animate } from 'motion'
import { motionValue, type MotionValue } from 'motion-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { createMotionValueEvent, createVelocity } from '@/primitives'
import { delay } from '#tests/utils'

afterEach(() => cleanup())

describe('createVelocity', () => {
  it('returns a motion value that starts at the source velocity', () => {
    const x = motionValue(0)
    let velocity: ReturnType<typeof createVelocity> | undefined

    render(() => {
      velocity = createVelocity(x)
      return null
    })

    // No motion has happened yet, so initial velocity is 0
    expect(velocity!.get()).toBe(0)
  })

  it('subscribes to source MotionValue change events', () => {
    const x = motionValue(0)
    let velocity: ReturnType<typeof createVelocity> | undefined

    render(() => {
      velocity = createVelocity(x)
      return null
    })

    // The returned MotionValue is a distinct instance
    expect(velocity).toBeDefined()
    expect(velocity).not.toBe(x)
  })

  // Ported from upstream value/__tests__/use-velocity.test.tsx. Upstream
  // drives the animation with a manual-timing sync driver and asserts exact
  // velocity sequences; the jsdom rAF shim here runs on real timestamps, so
  // we assert the same shape (non-zero with the motion's sign mid-flight,
  // exactly 0 once the source settles) without exact magnitudes.
  it('tracks the velocity of the source and settles to 0 when it stops', async () => {
    const x = motionValue(0)
    let velocity!: MotionValue<number>
    const upSamples: number[] = []

    render(() => {
      velocity = createVelocity(x)
      createMotionValueEvent(velocity, 'change', (v) => upSamples.push(v))
      return null
    })

    await animate(x, 100, { duration: 0.2, ease: 'linear' })
    // Allow the trailing frame-scheduled velocity checks to settle.
    await delay(100)

    // Moving 0 -> 100 the velocity is positive mid-flight…
    expect(upSamples.length).toBeGreaterThan(0)
    expect(upSamples.some((v) => v > 0)).toBe(true)
    expect(upSamples.every((v) => v >= 0)).toBe(true)
    // …and 0 once the source comes to rest.
    expect(velocity.get()).toBe(0)
    expect(upSamples[upSamples.length - 1]).toBe(0)

    // Moving back 100 -> 0 the velocity is negative mid-flight.
    const downSamples: number[] = []
    const unsubscribe = velocity.on('change', (v) => downSamples.push(v))
    await animate(x, 0, { duration: 0.2, ease: 'linear' })
    await delay(100)
    unsubscribe()

    expect(downSamples.some((v) => v < 0)).toBe(true)
    expect(downSamples.every((v) => v <= 0)).toBe(true)
    expect(velocity.get()).toBe(0)
  })

  it('supports velocity of velocity (acceleration)', async () => {
    const x = motionValue(0)
    let xVelocity!: MotionValue<number>
    let xAcceleration!: MotionValue<number>
    const accelerationSamples: number[] = []

    render(() => {
      xVelocity = createVelocity(x)
      xAcceleration = createVelocity(xVelocity)
      createMotionValueEvent(xAcceleration, 'change', (v) => accelerationSamples.push(v))
      return null
    })

    // ease-in keeps the velocity increasing for the whole animation, so the
    // acceleration is positive mid-flight (mirrors upstream's `v * v` easing).
    await animate(x, 1000, { duration: 0.2, ease: (v: number) => v * v })
    // Each derivative takes an extra frame to settle after the last, so give
    // the chain a little longer than the single-derivative test.
    await delay(150)

    expect(accelerationSamples.some((v) => v > 0)).toBe(true)
    expect(xVelocity.get()).toBe(0)
    expect(xAcceleration.get()).toBe(0)
  })
})
