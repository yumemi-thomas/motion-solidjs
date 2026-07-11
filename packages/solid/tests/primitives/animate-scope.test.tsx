import { cleanup, render } from '@solidjs/testing-library'
import { afterEach, describe, expect, it } from 'vitest'
import { createAnimate } from '@/primitives'
import { delay } from '#tests/utils'

// Ported from framer-motion's animation/hooks/__tests__/use-animate.test.tsx.
// The MotionConfig skipAnimations case is intentionally not ported —
// skipAnimations doesn't exist in this port yet.

afterEach(() => cleanup())

type CreateAnimateResult = ReturnType<typeof createAnimate<HTMLDivElement>>

function renderScope() {
  let scope!: CreateAnimateResult[0]
  let animate!: CreateAnimateResult[1]

  const { unmount } = render(() => {
    const [s, a] = createAnimate<HTMLDivElement>()
    scope = s
    animate = a
    return (
      <div ref={s.set}>
        <span />
      </div>
    )
  })

  return { scope, animate, unmount }
}

describe('createAnimate', () => {
  it('animates the provided element', async () => {
    const { scope, animate } = renderScope()

    await animate(scope.current!, { opacity: 0.5 }, { duration: 0.1 })

    expect(scope.current!.style.opacity).toBe('0.5')
  })

  it('animates elements matched by a scoped selector', async () => {
    const { scope, animate } = renderScope()

    await animate('span', { opacity: 0.25 }, { duration: 0.1 })

    const child = scope.current!.querySelector('span') as HTMLElement
    expect(child.style.opacity).toBe('0.25')
  })

  it('removes animations from scope when finished', async () => {
    const { scope, animate } = renderScope()

    const animation = animate(scope.current!, { opacity: 1 }, { duration: 0.1 })

    expect(scope.animations.length).toBe(1)

    await animation.finished
    // Pruning happens after the finished promise resolves; give it a frame,
    // as upstream does with requestAnimationFrame.
    await delay(20)

    expect(scope.animations.length).toBe(0)
  })

  it('stops animations when unmounted', async () => {
    const { scope, animate, unmount } = renderScope()
    const element = scope.current!

    let frameCount = 0
    animate(
      element,
      { opacity: 0.5 },
      {
        duration: 20,
        ease: 'linear',
        onUpdate: () => frameCount++,
      },
    )

    await delay(60)
    expect(frameCount).toBeGreaterThan(0)

    unmount()
    const framesAtUnmount = frameCount
    // A render step scheduled before stop() may still flush the last computed
    // value; let it drain before sampling the settled style.
    await delay(20)
    const opacityAfterStop = element.style.opacity

    await delay(100)

    // The animation actually stopped: no further updates and the value no
    // longer progresses.
    expect(frameCount).toBe(framesAtUnmount)
    expect(element.style.opacity).toBe(opacityAfterStop)
  })
})
