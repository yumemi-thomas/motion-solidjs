import { describe, expect, it } from 'vitest'
import { checkReorder } from '@/components/reorder/utils'

const order = [
  { value: 'a', layout: { min: 0, max: 100 } },
  { value: 'b', layout: { min: 100, max: 200 } },
  { value: 'c', layout: { min: 200, max: 300 } },
]

describe('checkReorder', () => {
  it('returns the same order before the dragged item crosses its neighbour', () => {
    expect(checkReorder(order, 'a', 40, 1)).toBe(order)
  })

  it('moves forward after crossing the next item center without mutating input', () => {
    const next = checkReorder(order, 'a', 60, 1)
    expect(next.map(({ value }) => value)).toEqual(['b', 'a', 'c'])
    expect(order.map(({ value }) => value)).toEqual(['a', 'b', 'c'])
  })

  it('moves backward after crossing the previous item center', () => {
    const next = checkReorder(order, 'c', -60, -1)
    expect(next.map(({ value }) => value)).toEqual(['a', 'c', 'b'])
  })

  it('returns the same order when instantaneous velocity is zero (upstream parity)', () => {
    expect(checkReorder(order, 'b', 60, 0)).toBe(order)
    expect(checkReorder(order, 'b', -60, 0)).toBe(order)
  })

  it('ignores missing items and list edges', () => {
    expect(checkReorder(order, 'missing', 100, 1)).toBe(order)
    expect(checkReorder(order, 'a', -100, -1)).toBe(order)
    expect(checkReorder(order, 'c', 100, 1)).toBe(order)
  })
})
