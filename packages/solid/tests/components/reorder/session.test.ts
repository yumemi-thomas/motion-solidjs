import { createRoot } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'
import { createReorderSession } from '@/components/reorder/session'

const box = (min: number, max: number) => ({
  x: { min, max },
  y: { min, max },
})

describe('reorder session', () => {
  it('applies a measured swap to the full virtualized values array', () => {
    createRoot((dispose) => {
      const onReorder = vi.fn()
      const session = createReorderSession({
        axis: () => 'y',
        values: () => ['a', 'hidden', 'b'],
        groupRef: () => null,
        onReorder,
      })

      session.registerItem('a', box(0, 100))
      session.registerItem('b', box(100, 200))
      session.updateOrder('a', 60, 1)

      expect(onReorder).toHaveBeenCalledWith(['b', 'hidden', 'a'])
      dispose()
    })
  })

  it('ignores measurements for values outside the group', () => {
    createRoot((dispose) => {
      const onReorder = vi.fn()
      const session = createReorderSession({
        axis: () => 'y',
        values: () => ['a', 'b'],
        groupRef: () => null,
        onReorder,
      })

      session.registerItem('missing', box(0, 100))
      session.updateOrder('missing', 60, 1)

      expect(onReorder).not.toHaveBeenCalled()
      dispose()
    })
  })
})
