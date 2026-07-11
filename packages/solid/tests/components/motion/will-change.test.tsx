// Ported from motion/react:
//  - packages/framer-motion/src/value/use-will-change/__tests__/will-change.test.tsx
//  - packages/framer-motion/src/gestures/drag/__tests__/index.test.tsx
//    ("willChange is applied correctly" cases)
//
// Upstream runs every behavior twice: once with an explicit `useWillChange()`
// motion value in `style`, and once via `MotionGlobalConfig.WillChange`
// injection (the framer-motion feature-bundle path). The port never sets
// `MotionGlobalConfig.WillChange` — auto-injection is opt-in upstream too —
// so each behavior is ported once against the explicit `createWillChange()`
// primitive (motion-dom's `addValueToWillChange` is a no-op without either).
//
// React-isms translated to Solid: `rerender` with new props → a
// signal-driven `animate` prop; `useWillChange`/`useMotionValue` →
// `createWillChange`/`motionValue` at test scope (no re-render means no need
// to memoise inside the component body); jest-dom's `toHaveStyle` → reading
// the inline `will-change` declaration directly.
import { cleanup, render } from '@solidjs/testing-library'
import { frame, motionValue, type TargetAndTransition } from 'motion-dom'
import { createSignal } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
import { motion } from '@/components'
import { createWillChange } from '@/primitives/create-will-change'
import { delay } from '#tests/utils'
import { drag, nextFrame } from '../../features/gestures/drag-test-utils'

afterEach(() => {
  // Same defense as tests/features/gestures/drag.test.tsx: release any
  // PanSession window listeners/drag locks a drag test may have left behind.
  window.dispatchEvent(
    new PointerEvent('pointerup', {
      bubbles: true,
      isPrimary: true,
      pointerId: 1,
      pointerType: 'mouse',
    }),
  )
  cleanup()
})

function willChangeOf(element: Element) {
  return (element as HTMLElement).style.getPropertyValue('will-change')
}

describe('willChange', () => {
  it('renders values defined in animate on initial render', async () => {
    const willChange = createWillChange()
    const opacity = motionValue(0)

    const wrapper = render(() => (
      <motion.div
        data-testid="box"
        animate={{ x: 100, backgroundColor: '#000' }}
        style={{ opacity, 'will-change': willChange }}
      />
    ))

    await delay(50)

    expect(willChangeOf(wrapper.getByTestId('box'))).toBe('transform')
  })

  it("doesn't render CSS variables or non-hardware-accelerated values", async () => {
    const willChange = createWillChange()

    const wrapper = render(() => (
      <motion.div
        data-testid="box"
        animate={{
          filter: 'blur(10px)',
          background: '#000',
          '--test': '#000',
        }}
        style={{ 'will-change': willChange }}
      />
    ))

    await delay(50)

    // `filter` is hardware-accelerated so will-change upgrades to
    // "transform"; `background` and the CSS variable must not appear (the
    // ported WillChangeMotionValue only ever renders "auto" or "transform",
    // so the equality assertion covers both halves of the upstream check).
    expect(willChangeOf(wrapper.getByTestId('box'))).toBe('transform')
  })

  it('externally-provided motion values are not added to will-change', async () => {
    const willChange = createWillChange()
    const opacity = motionValue(0)
    const height = motionValue(100)

    const wrapper = render(() => (
      <motion.div data-testid="box" style={{ opacity, height, 'will-change': willChange }} />
    ))

    await delay(50)

    const rendered = willChangeOf(wrapper.getByTestId('box'))
    expect(rendered).not.toContain('opacity')
    expect(rendered).not.toContain('height')
    expect(willChange.get()).toBe('auto')
  })

  it("doesn't remove values when they finish animating", async () => {
    const willChange = createWillChange()
    const completed = new Promise<void>((resolve) => {
      const wrapper = render(() => (
        <motion.div
          data-testid="box"
          transition={{ duration: 0.1 }}
          animate={{ x: 100 }}
          style={{ 'will-change': willChange }}
          onAnimationComplete={() => {
            frame.postRender(() => {
              expect(willChangeOf(wrapper.getByTestId('box'))).toBe('transform')
              resolve()
            })
          }}
        />
      ))
    })

    await delay(50)
    await completed
  })

  it('adds values when they start animating', async () => {
    const willChange = createWillChange()
    const [animate, setAnimate] = createSignal<TargetAndTransition>({})

    const wrapper = render(() => (
      <motion.div
        data-testid="box"
        initial={false}
        animate={animate()}
        transition={{ duration: 0.1 }}
        style={{ 'will-change': willChange }}
      />
    ))

    await delay(50)
    expect(willChangeOf(wrapper.getByTestId('box'))).not.toBe('transform')

    setAnimate({ x: 100 })
    await delay(50)

    expect(willChangeOf(wrapper.getByTestId('box'))).toBe('transform')
  })

  it("doesn't remove values when animation interrupted", async () => {
    const willChange = createWillChange()
    const [animate, setAnimate] = createSignal<TargetAndTransition>({})

    const wrapper = render(() => (
      <motion.div
        data-testid="box"
        initial={{ x: 0 }}
        animate={animate()}
        transition={{ duration: 0.1 }}
        style={{ 'will-change': willChange }}
      />
    ))

    await delay(50)
    expect(willChangeOf(wrapper.getByTestId('box'))).not.toBe('transform')

    setAnimate({ x: 100 })
    await delay(50)
    expect(willChangeOf(wrapper.getByTestId('box'))).toBe('transform')

    setAnimate({ x: 200 })
    await delay(50)
    expect(willChangeOf(wrapper.getByTestId('box'))).toBe('transform')
  })
})

// Ported from upstream's drag suite — the port's forked drag controller calls
// motion-dom's `addValueToWillChange` on drag start (per-axis) and on
// momentum animation start (src/features/gestures/drag/
// visual-element-drag-controls.ts).
describe('willChange — drag', () => {
  it('willChange is applied correctly', async () => {
    const willChange = createWillChange()

    const wrapper = render(() => (
      <motion.div
        data-testid="draggable"
        drag
        dragTransition={{
          bounceStiffness: 100000,
          bounceDamping: 100000,
        }}
        style={{ 'will-change': willChange }}
      />
    ))

    const pointer = await drag(wrapper.getByTestId('draggable')).to(100, 100)
    await nextFrame()

    expect(willChange.get()).toBe('transform')

    pointer.end()
  })

  it('willChange is applied correctly when other values are animating', async () => {
    const willChange = createWillChange()

    const wrapper = render(() => (
      <motion.div
        data-testid="draggable"
        drag="y"
        dragTransition={{
          bounceStiffness: 100000,
          bounceDamping: 100000,
        }}
        initial={{ x: 0 }}
        animate={{ x: 100 }}
        transition={{ duration: 5 }}
        style={{ 'will-change': willChange }}
      />
    ))

    const pointer = await drag(wrapper.getByTestId('draggable')).to(100, 100)
    await nextFrame()

    expect(willChangeOf(wrapper.getByTestId('draggable'))).toBe('transform')

    pointer.end()
    await nextFrame()

    expect(willChangeOf(wrapper.getByTestId('draggable'))).toBe('transform')
  })
})
