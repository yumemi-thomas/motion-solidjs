import { createRoot, createSignal } from 'solid-js'
import { frame, motionValue } from 'motion-dom'
import { describe, expect, it } from 'vitest'
import { createCombinedMotionValue, createComputed } from '@/primitives'

const nextFrame = () => new Promise<void>((resolve) => frame.postRender(() => resolve()))

describe('derived MotionValue lifecycle', () => {
  it('keeps the documented createCombinedMotionValue adapter working', async () => {
    await createRoot(async (dispose) => {
      const x = motionValue(1)
      const y = motionValue(2)
      const combined = createCombinedMotionValue(() => x.get() + y.get())
      combined.subscribe([x, y])

      expect(combined.value.get()).toBe(3)
      x.set(4)
      y.set(5)
      await nextFrame()
      expect(combined.value.get()).toBe(9)

      dispose()
    })
  })

  it('replaces public adapter subscriptions instead of leaking old sources', async () => {
    await createRoot(async (dispose) => {
      const x = motionValue(1)
      const y = motionValue(2)
      const combined = createCombinedMotionValue(() => x.get() + y.get())
      combined.subscribe([x])
      combined.subscribe([y])

      x.set(10)
      await nextFrame()
      expect(combined.value.get()).toBe(3)

      y.set(5)
      await nextFrame()
      expect(combined.value.get()).toBe(15)

      dispose()
    })
  })

  it('owns dynamic dependency re-subscription inside createComputed', async () => {
    await createRoot(async (dispose) => {
      const x = motionValue(1)
      const y = motionValue(10)
      const [useX, setUseX] = createSignal(true, { ownedWrite: true })
      const selected = createComputed(() => (useX() ? x.get() : y.get()))

      expect(selected.get()).toBe(1)
      setUseX(false)
      await Promise.resolve()
      expect(selected.get()).toBe(10)

      x.set(2)
      await nextFrame()
      expect(selected.get()).toBe(10)

      y.set(20)
      await nextFrame()
      expect(selected.get()).toBe(20)

      dispose()
    })
  })
})
