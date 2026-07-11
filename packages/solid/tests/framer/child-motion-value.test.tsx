import { cleanup, render } from '@solidjs/testing-library'
import { frame, motionValue } from 'motion-dom'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
import { motion } from '@/components'

afterEach(() => cleanup())

const nextPostRender = () => new Promise<void>((resolve) => frame.postRender(() => resolve()))

// Ported from framer-motion's src/motion/__tests__/child-motion-value.test.tsx.
describe('framer parity — child as MotionValue', () => {
  it('accepts motion values as children', () => {
    const child = motionValue(1)
    const wrapper = render(() => <motion.div>{child}</motion.div>)

    expect(wrapper.container.firstElementChild?.textContent).toBe('1')
  })

  it('accepts motion values as children for motion.text inside an svg', () => {
    const child = motionValue(3)
    const wrapper = render(() => (
      <svg>
        <motion.text>{child}</motion.text>
      </svg>
    ))

    expect(wrapper.container.querySelector('text')?.textContent).toBe('3')
  })

  it('updates textContent when the motion value changes', async () => {
    const child = motionValue(1)
    const wrapper = render(() => <motion.div>{child}</motion.div>)

    child.set(2)
    await nextPostRender()

    expect(wrapper.container.firstElementChild?.textContent).toBe('2')
  })

  // From framer-motion's src/value/__tests__/use-motion-value.test.tsx
  // "accepts new motion values", adapted to the child position (upstream swaps
  // a style MotionValue; here one MotionValue child is replaced by another and
  // the text must re-subscribe to the new value).
  it('accepts a new motion value swapped in as the sole child', async () => {
    const first = motionValue(1)
    const second = motionValue(5)
    const [child, setChild] = createSignal(first)
    const wrapper = render(() => <motion.div>{child()}</motion.div>)

    expect(wrapper.container.firstElementChild?.textContent).toBe('1')

    setChild(second)
    flush()
    await nextPostRender()
    expect(wrapper.container.firstElementChild?.textContent).toBe('5')

    // The swapped-in value must be live, and the old one disconnected.
    first.set(2)
    second.set(6)
    await nextPostRender()
    expect(wrapper.container.firstElementChild?.textContent).toBe('6')
  })

  it('updates svg text when the motion value changes', async () => {
    const child = motionValue(3)
    const wrapper = render(() => (
      <svg>
        <motion.text>{child}</motion.text>
      </svg>
    ))

    child.set(4)
    await nextPostRender()

    expect(wrapper.container.querySelector('text')?.textContent).toBe('4')
  })
})
