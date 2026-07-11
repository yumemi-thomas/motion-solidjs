import { cleanup, fireEvent, render } from '@solidjs/testing-library'
import { createEffect, flush } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
import { createCycle } from '@/primitives'
import { delay } from '#tests/utils'

// Ported from framer-motion's utils/__tests__/use-cycle.test.tsx.

afterEach(() => cleanup())

describe('createCycle', () => {
  it('cycles through given states', async () => {
    const results: number[] = []

    const { container } = render(() => {
      const [latest, cycle] = createCycle(1, 2, 3, 4)
      createEffect(
        () => latest(),
        (v) => {
          if (results[results.length - 1] !== v) results.push(v)
        },
      )
      return <div onClick={() => cycle()} />
    })

    const element = container.firstElementChild as Element

    // Effects are batched per flush in Solid, so wait between clicks so the
    // effect observes every intermediate value (mirrors React re-rendering
    // once per click in the upstream test).
    await delay(0)
    fireEvent.click(element)
    await delay(0)
    fireEvent.click(element)
    await delay(0)
    fireEvent.click(element)
    await delay(0)
    fireEvent.click(element)
    await delay(0)

    expect(results).toEqual([1, 2, 3, 4, 1])
  })

  it('jumps to a given index', () => {
    let latest!: () => number

    const { container } = render(() => {
      const [item, cycle] = createCycle(1, 2, 3, 4)
      latest = item
      return <div onClick={() => cycle(2)} />
    })

    fireEvent.click(container.firstElementChild as Element)
    // Signal writes from event handlers are batched; flush so the accessor
    // reflects the click.
    flush()

    expect(latest()).toBe(3)
  })

  it('is not functionally bound by the render cycle', () => {
    // Upstream asserts that calling cycle twice in one event handler advances
    // twice (React state updater form). In Solid the equivalent guarantee is
    // that consecutive synchronous calls each advance the internal index.
    let latest!: () => number

    const { container } = render(() => {
      const [item, cycle] = createCycle(1, 2, 3, 4)
      latest = item
      return (
        <div
          onClick={() => {
            cycle()
            cycle()
          }}
        />
      )
    })

    fireEvent.click(container.firstElementChild as Element)
    flush()

    expect(latest()).toBe(3)
  })
})
