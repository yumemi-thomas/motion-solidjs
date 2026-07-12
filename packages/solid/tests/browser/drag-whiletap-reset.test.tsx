import { cleanup, render } from '@solidjs/testing-library'
import { afterEach, describe, expect, it } from 'vitest'
import { motion } from '@/components'
import { nextFrame } from '../features/gestures/drag-test-utils'
import { wait } from './helpers'

afterEach(() => {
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

// Companion to reorder-whiletap-reset: the same press/drag pointerup ordering
// applies to any drag + whileTap combination, with no Reorder involved.

function firePointer(target: EventTarget, type: string, x: number, y: number) {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    isPrimary: true,
    pointerId: 1,
    pointerType: 'mouse',
    clientX: x,
    clientY: y,
    button: 0,
    buttons: type === 'pointerup' ? 0 : 1,
  })
  Object.defineProperty(event, 'pageX', { configurable: true, value: x + window.scrollX })
  Object.defineProperty(event, 'pageY', { configurable: true, value: y + window.scrollY })
  target.dispatchEvent(event)
}

function scaleOf(el: HTMLElement): number {
  const transform = getComputedStyle(el).transform
  if (transform === 'none') return 1
  const match = /^matrix\(([^,]+),/.exec(transform)
  return match ? Number.parseFloat(match[1]) : Number.NaN
}

describe('drag + whileTap', () => {
  it('resets the whileTap scale after a plain drag', async () => {
    render(() => (
      <motion.div
        data-testid="box"
        drag
        dragMomentum={false}
        whileTap={{ scale: 1.1 }}
        transition={{ duration: 0.1 }}
        style={{ width: '100px', height: '100px', background: '#f0c' }}
      />
    ))
    await wait(100)

    const box = document.querySelector('[data-testid="box"]') as HTMLElement
    const rect = box.getBoundingClientRect()
    const x = rect.left + 50
    const y = rect.top + 50

    firePointer(box, 'pointerdown', x, y)
    await nextFrame()
    await wait(50)
    expect(scaleOf(box)).toBeGreaterThan(1)

    for (let step = 1; step <= 6; step++) {
      firePointer(window, 'pointermove', x + step * 10, y)
      await nextFrame()
      await wait(20)
    }
    firePointer(window, 'pointerup', x + 60, y)
    await nextFrame()

    await wait(500)
    expect(scaleOf(box)).toBeCloseTo(1, 2)
  })
})
