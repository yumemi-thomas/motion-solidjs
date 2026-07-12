import { cleanup, render } from '@solidjs/testing-library'
import { createSignal, For } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
import { Reorder } from '@/components'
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

// Regression: after a drag that triggered a reorder (Solid's For moves the
// DOM node mid-gesture), the whileTap exit never applied and the item kept
// its pressed scale forever. motion/react resets to scale 1.

const initialItems = ['a', 'b', 'c', 'd']

const styles = `
body { margin: 0; padding: 0; }
ul { list-style: none; padding: 0; margin: 0; width: 300px; position: relative; }
li {
  height: 40px;
  margin-bottom: 10px;
  background: white;
  border: 1px solid #999;
  border-radius: 5px;
  position: relative;
  flex-shrink: 0;
}
`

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

function mount() {
  const [items, setItems] = createSignal(initialItems)
  render(() => (
    <>
      <Reorder.Group axis="y" values={items()} onReorder={setItems}>
        <For each={items()}>
          {(item) => (
            <Reorder.Item
              value={item}
              id={item}
              whileTap={{ scale: 1.04 }}
              transition={{ duration: 0.1 }}
            >
              <span>{item}</span>
            </Reorder.Item>
          )}
        </For>
      </Reorder.Group>
      <style>{styles}</style>
    </>
  ))
  return { items }
}

describe('Reorder whileTap reset', () => {
  it('resets the whileTap scale after a drag that reorders', async () => {
    const { items } = mount()
    await wait(100)

    const itemA = document.querySelector('#a') as HTMLElement
    const rect = itemA.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const startY = rect.top + rect.height / 2

    firePointer(itemA, 'pointerdown', x, startY)
    await nextFrame()
    await wait(50)
    expect(scaleOf(itemA)).toBeGreaterThan(1)

    for (let step = 1; step <= 8; step++) {
      firePointer(window, 'pointermove', x, startY + (75 * step) / 8)
      await nextFrame()
      await wait(20)
    }
    firePointer(window, 'pointerup', x, startY + 75)
    await nextFrame()

    // The reorder must have happened (the DOM node moved mid-gesture).
    expect(items()).toEqual(['b', 'a', 'c', 'd'])

    // Give the tap-exit animation ample time, then the scale must be back
    // to 1 like motion/react.
    await wait(500)
    expect(scaleOf(itemA)).toBeCloseTo(1, 2)
  })
})
