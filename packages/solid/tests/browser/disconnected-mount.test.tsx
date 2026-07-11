import { render as solidRender } from '@solidjs/web'
import { afterEach, describe, expect, it } from 'vitest'
import { Motion } from '@/components'

// Pins the connection gate in create-motion.ts (`onConnected` + rAF poll):
// a subtree built off-document and inserted later (CSR route transitions)
// must defer its initial animation pass until the element connects, and the
// 60-frame leak guard flushes anyway when it never does.
//
// Waits are frame-counted, not wall-clock: the gate counts rAF frames, so
// frame-based waits stay on the right side of the cap at any frame rate.

const frames = (n: number) =>
  new Promise<void>((resolve) => {
    let i = 0
    const tick = () => (++i >= n ? resolve() : void requestAnimationFrame(tick))
    requestAnimationFrame(tick)
  })

const untilStyle = async (el: HTMLElement, prop: string, value: string, capFrames = 120) => {
  for (let i = 0; i < capFrames; i++) {
    if (el.style.getPropertyValue(prop) === value) return
    await frames(1)
  }
}

describe('mount while disconnected', () => {
  let dispose: (() => void) | undefined
  let container: HTMLDivElement | undefined

  afterEach(() => {
    dispose?.()
    container?.remove()
  })

  it('defers the initial animation until the element connects', async () => {
    container = document.createElement('div')
    dispose = solidRender(
      () => (
        <Motion
          data-testid="m"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.5 }}
          transition={{ type: false }}
        />
      ),
      container,
    )
    const el = container.querySelector('[data-testid="m"]')
    if (!(el instanceof HTMLElement)) throw new Error('motion element not rendered')
    expect(el.isConnected).toBe(false)

    // Mounted but off-document, well under the 60-frame cap: the gate must
    // hold the animation back.
    await frames(10)
    expect(el.style.opacity).toBe('0')

    document.body.appendChild(container)
    await untilStyle(el, 'opacity', '0.5')
    expect(el.style.opacity).toBe('0.5')
  })

  it('flushes anyway once the 60-frame leak guard expires', async () => {
    container = document.createElement('div')
    dispose = solidRender(
      () => (
        <Motion
          data-testid="m"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.5 }}
          transition={{ type: false }}
        />
      ),
      container,
    )
    const el = container.querySelector('[data-testid="m"]')
    if (!(el instanceof HTMLElement)) throw new Error('motion element not rendered')

    // Never attached: after the cap the gate gives up and dispatches anyway
    // (bounded wait, not a dropped animation).
    await frames(65)
    await untilStyle(el, 'opacity', '0.5')
    expect(el.style.opacity).toBe('0.5')
  })

  it('shares one connection poll across a disconnected subtree', async () => {
    container = document.createElement('div')
    const originalRequestAnimationFrame = window.requestAnimationFrame
    let scheduledFrames = 0
    window.requestAnimationFrame = (callback) => {
      scheduledFrames += 1
      return originalRequestAnimationFrame(callback)
    }

    try {
      dispose = solidRender(
        () => (
          <>
            {Array.from({ length: 12 }, (_, index) => (
              <Motion
                data-index={index}
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.5 }}
                transition={{ type: false }}
              />
            ))}
          </>
        ),
        container,
      )

      await frames(2)
      // Two waits above schedule their own callbacks. The connection gate
      // should add one shared chain, not one chain per motion handle.
      expect(scheduledFrames).toBeLessThan(10)
    } finally {
      window.requestAnimationFrame = originalRequestAnimationFrame
    }
  })
})
