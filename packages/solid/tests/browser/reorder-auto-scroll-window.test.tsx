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

// Deliberate divergence from motion/react: window auto-scroll must only run
// when scrolling can reveal more of the group. Upstream scrolls the document
// to its end whenever the pointer nears the viewport edge — even for a small,
// fully visible list — which drags the page out from under the user.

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

// Real-mouse semantics on a scrolling page: clientY stays viewport-anchored,
// pageY = clientY + scroll. Constructed events report pageY === clientY, so
// override explicitly.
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

async function dragTowardBottomEdge(el: HTMLElement) {
  const rect = el.getBoundingClientRect()
  const x = rect.left + rect.width / 2
  const startY = rect.top + rect.height / 2
  const edgeY = window.innerHeight - 20
  firePointer(el, 'pointerdown', x, startY)
  await nextFrame()
  const steps = 6
  for (let step = 1; step <= steps; step++) {
    firePointer(window, 'pointermove', x, startY + ((edgeY - startY) * step) / steps)
    await nextFrame()
    await wait(20)
  }
  // Hold in the edge zone with downward micro-movement so velocity stays
  // positive while auto-scroll gets frames to act.
  for (let jitter = 0; jitter < 10; jitter++) {
    firePointer(window, 'pointermove', x, edgeY + (jitter % 2))
    await nextFrame()
    await wait(20)
  }
  firePointer(window, 'pointerup', x, edgeY)
  await nextFrame()
  await wait(100)
}

function mount(items: string[], topSpacer = 0) {
  const [values, setValues] = createSignal(items)
  render(() => (
    <>
      <div style={{ height: `${topSpacer}px` }} />
      <Reorder.Group axis="y" values={values()} onReorder={setValues}>
        <For each={values()}>
          {(item) => (
            <Reorder.Item value={item} id={item} transition={{ duration: 0.1 }}>
              <span>{item}</span>
            </Reorder.Item>
          )}
        </For>
      </Reorder.Group>
      <div style={{ height: '900px' }} />
      <style>{styles}</style>
    </>
  ))
}

describe('Reorder window auto-scroll', () => {
  it('does not scroll when body is viewport-sized and content overflows it (docs layout)', async () => {
    // The docs app's body is a viewport-height flex column whose content
    // overflows it, so body.getBoundingClientRect() does NOT contain the
    // page content. Deriving the scroll edge from that rect put the "end"
    // thousands of px off-screen once scrolled, firing a max-intensity
    // scrollBy from a drag anywhere on the page.
    const style = document.createElement('style')
    style.textContent = 'body { height: 100vh !important; min-height: 100vh !important; }'
    document.head.append(style)
    try {
      // List sits 800px down the page; scrolled there it fills the top of
      // the viewport while body's border box ends far above it.
      mount(['a', 'b', 'c', 'd'], 800)
      await wait(100)
      window.scrollTo(0, 800)
      await wait(100)

      const itemA = document.querySelector('#a') as HTMLElement
      const rect = itemA.getBoundingClientRect()
      const x = rect.left + rect.width / 2
      const startY = rect.top + rect.height / 2
      firePointer(itemA, 'pointerdown', x, startY)
      await nextFrame()
      // A small mid-viewport drag — nowhere near the real viewport edge.
      for (let step = 1; step <= 4; step++) {
        firePointer(window, 'pointermove', x, startY + step * 10)
        await nextFrame()
        await wait(20)
      }
      firePointer(window, 'pointerup', x, startY + 40)
      await nextFrame()
      await wait(100)

      expect(window.scrollY).toBe(800)
    } finally {
      style.remove()
    }
  })

  it('does not scroll the document when the group is fully visible', async () => {
    // 4 items (200px) — fully visible in the 660px viewport, page scrollable
    // via the spacer below.
    mount(['a', 'b', 'c', 'd'])
    await wait(100)
    expect(window.scrollY).toBe(0)

    await dragTowardBottomEdge(document.querySelector('#a') as HTMLElement)

    expect(window.scrollY).toBe(0)
  })

  it('scrolls the document when the group extends past the viewport bottom', async () => {
    // 16 items (800px) — extends below the 660px viewport, so auto-scroll
    // toward the bottom edge reveals more of the group.
    mount(Array.from({ length: 16 }, (_, index) => `item-${index}`))
    await wait(100)
    expect(window.scrollY).toBe(0)

    await dragTowardBottomEdge(document.querySelector('#item-0') as HTMLElement)

    expect(window.scrollY).toBeGreaterThan(0)
  })
})
