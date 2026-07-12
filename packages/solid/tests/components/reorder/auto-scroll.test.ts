import { afterEach, describe, expect, it } from 'vitest'
import { createAutoScrollSession } from '@/components/reorder/auto-scroll'

function createScrollableGroup() {
  const scrollable = document.createElement('div')
  scrollable.style.overflowY = 'auto'
  Object.defineProperties(scrollable, {
    clientHeight: { configurable: true, value: 200 },
    scrollHeight: { configurable: true, value: 1000 },
  })
  scrollable.getBoundingClientRect = () =>
    ({ top: 0, bottom: 200, left: 0, right: 200, width: 200, height: 200 }) as DOMRect
  const group = document.createElement('ul')
  // The group overflows the scrollport (bottom 1000 > visible 200) so the
  // reveal gate allows auto-scroll — jsdom rects default to all zeros.
  group.getBoundingClientRect = () =>
    ({ top: 0, bottom: 1000, left: 0, right: 200, width: 200, height: 1000 }) as DOMRect
  scrollable.append(group)
  document.body.append(scrollable)
  return { group, scrollable }
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('reorder auto-scroll session', () => {
  it('keeps concurrent group sessions isolated during cleanup', () => {
    const first = createScrollableGroup()
    const second = createScrollableGroup()
    const firstSession = createAutoScrollSession()
    const secondSession = createAutoScrollSession()

    firstSession.update(first.group, 195, 'y', 10)
    secondSession.update(second.group, 195, 'y', 10)
    expect(first.scrollable.scrollTop).toBeGreaterThan(0)
    expect(second.scrollable.scrollTop).toBeGreaterThan(0)

    firstSession.end()
    const previousSecondScroll = second.scrollable.scrollTop
    secondSession.update(second.group, 195, 'y', 0)

    expect(first.scrollable.scrollTop).toBeGreaterThan(0)
    expect(second.scrollable.scrollTop).toBeGreaterThan(previousSecondScroll)
  })

  it('requires directional velocity to restart after the session ends', () => {
    const { group, scrollable } = createScrollableGroup()
    const session = createAutoScrollSession()

    session.update(group, 195, 'y', 10)
    session.end()
    const previousScroll = scrollable.scrollTop
    session.update(group, 195, 'y', 0)

    expect(scrollable.scrollTop).toBe(previousScroll)
  })
})
