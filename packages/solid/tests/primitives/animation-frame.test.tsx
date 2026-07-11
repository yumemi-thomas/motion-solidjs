import { cleanup, render } from '@solidjs/testing-library'
import { createSignal } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
import { MotionConfig } from '@/components'
import { createAnimationFrame } from '@/primitives'
import { delay } from '#tests/utils'

// Ported from framer-motion's utils/__tests__/use-animation-frame.test.tsx.
// The jsdom rAF shim in tests/setup.ts drives frames on the macrotask queue,
// so real-time deltas are milliseconds rather than the ~16ms jest timers
// upstream asserts against — we assert frame count and monotonicity instead
// of absolute elapsed-time bounds.

afterEach(() => cleanup())

describe('createAnimationFrame', () => {
  it('fires every animation frame with increasing timestamps', async () => {
    const timestamps: number[] = []
    const deltas: number[] = []

    render(() => {
      createAnimationFrame((timestamp, delta) => {
        timestamps.push(timestamp)
        deltas.push(delta)
      })
      return null
    })

    await delay(100)

    expect(timestamps.length).toBeGreaterThan(2)
    // Timestamps are relative to the first frame…
    expect(timestamps[0]).toBe(0)
    // …and never go backwards.
    for (let i = 1; i < timestamps.length; i++) {
      expect(timestamps[i]).toBeGreaterThanOrEqual(timestamps[i - 1])
    }
    // Time actually progressed over the run.
    expect(timestamps[timestamps.length - 1]).toBeGreaterThan(0)
    expect(deltas.every((d) => d >= 0)).toBe(true)
  })

  it('uses the latest callback state', async () => {
    // Upstream swaps the callback via re-render and asserts the new closure is
    // used. Solid has no re-renders; the equivalent guarantee is that the
    // callback reads reactive state at call time, so updates take effect on
    // the next frame.
    const [increment, setIncrement] = createSignal(1)
    const output: number[] = [0]

    render(() => {
      createAnimationFrame(() => {
        output.push(output[output.length - 1] + increment())
      })
      return null
    })

    await delay(50)
    expect(output.length).toBeGreaterThan(1)
    // Frames so far advanced by the initial increment.
    expect(output[1] - output[0]).toBe(1)

    setIncrement(2)
    await delay(50)

    const last = output.length - 1
    expect(output[last] - output[last - 1]).toBe(2)
  })

  it('pauses when MotionConfig isStatic', async () => {
    let frameCount = 0

    const Consumer = () => {
      createAnimationFrame(() => frameCount++)
      return null
    }

    render(() => (
      <MotionConfig isStatic>
        <Consumer />
      </MotionConfig>
    ))

    await delay(100)

    expect(frameCount).toBe(0)
  })
})
