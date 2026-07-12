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
  window.scrollTo(0, 0)
  cleanup()
})

// Regression for the scroll-stale measurement bug: item boxes registered at
// mount (scrollY 0) went dead or cascaded when the drag happened at another
// scroll position. motion/react reorders exactly one slot in the same
// scenario regardless of scroll history.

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

// Trusted pointer events report page coordinates as client + scroll, but
// constructed (untrusted) events always report pageX/Y === clientX/Y, so
// emulate the trusted behaviour explicitly. Coordinates are viewport-space.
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

// Drag an item downward by `distance` viewport pixels in small steps, then
// release. Returns after animations have had a beat to settle.
async function dragDown(el: HTMLElement, distance: number) {
  const rect = el.getBoundingClientRect()
  const x = rect.left + rect.width / 2
  const startY = rect.top + rect.height / 2
  firePointer(el, 'pointerdown', x, startY)
  await nextFrame()
  const steps = 8
  for (let step = 1; step <= steps; step++) {
    firePointer(window, 'pointermove', x, startY + (distance * step) / steps)
    await nextFrame()
    await wait(20)
  }
  firePointer(window, 'pointerup', x, startY + distance)
  await nextFrame()
  await wait(100)
}

function mount(spacerHeight: number) {
  const [items, setItems] = createSignal(initialItems)
  const result = render(() => (
    <>
      <div style={{ height: `${spacerHeight}px` }} />
      <Reorder.Group axis="y" values={items()} onReorder={setItems}>
        <For each={items()}>
          {(item) => (
            <Reorder.Item
              value={item}
              id={item}
              dragTransition={{ bounceStiffness: 2000, bounceDamping: 10000 }}
              transition={{ duration: 0.1 }}
            >
              <span>{item}</span>
            </Reorder.Item>
          )}
        </For>
      </Reorder.Group>
      <div style={{ height: '800px' }} />
      <style>{styles}</style>
    </>
  ))
  return { items, result }
}

describe('Reorder on a scrolled page', () => {
  it('moves exactly one slot when the window scrolled between mount and drag', async () => {
    const { items } = mount(1600)
    await wait(100)

    window.scrollTo(0, 1600)
    await wait(100)

    const itemA = document.querySelector('#a') as HTMLElement
    // Pitch is 50px (40 height + 10 margin); 1.5 pitches crosses exactly one
    // neighbour centre.
    await dragDown(itemA, 75)

    expect(items()).toEqual(['b', 'a', 'c', 'd'])
  })

  it('moves exactly one slot when dragging after scrolling back up', async () => {
    const { items } = mount(1600)
    await wait(100)

    // First reorder low on the page, so any registry re-measure happens at a
    // high scroll offset...
    window.scrollTo(0, 1600)
    await wait(100)
    await dragDown(document.querySelector('#a') as HTMLElement, 75)
    expect(items()).toEqual(['b', 'a', 'c', 'd'])
    // Let the dragSnapToOrigin spring fully settle so the next drag starts
    // from a clean offset (matches real usage; upstream behaves the same
    // when a drag starts mid-spring).
    await wait(300)

    // ...then scroll back up and drag again. A registry holding boxes from a
    // different scroll position than the drag would cascade to the last slot.
    window.scrollTo(0, 1500)
    await wait(100)
    await dragDown(document.querySelector('#a') as HTMLElement, 75)

    expect(items()).toEqual(['b', 'c', 'a', 'd'])
  })

  it('moves exactly one slot with no scroll (baseline)', async () => {
    const { items } = mount(0)
    await wait(100)

    await dragDown(document.querySelector('#a') as HTMLElement, 75)

    expect(items()).toEqual(['b', 'a', 'c', 'd'])
  })
})
