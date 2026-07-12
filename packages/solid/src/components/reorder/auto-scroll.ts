// Port of motion-upstream's Reorder/utils/auto-scroll.ts. Mirrors upstream
// constants, WeakMap-keyed edge/limit tracking, and page→viewport coord
// adjustment so behaviour stays in lockstep — except the reveal gate below,
// a deliberate divergence documented on `canRevealGroupContent`.

const threshold = 50
const maxSpeed = 25

const overflowStyles = new Set(['auto', 'scroll'])

/**
 * Tracks which edge is currently driving the auto-scroll for a given
 * scrollable element. `"start"` is top (or left for the x axis), `"end"`
 * is bottom (or right).
 */
type ActiveEdge = 'start' | 'end' | null

function isScrollableElement(element: Element, axis: 'x' | 'y'): boolean {
  const style = getComputedStyle(element)
  const overflow = axis === 'x' ? style.overflowX : style.overflowY

  const isDocumentScroll = element === document.body || element === document.documentElement

  return overflowStyles.has(overflow) || isDocumentScroll
}

function findScrollableAncestor(element: Element | null, axis: 'x' | 'y'): HTMLElement | null {
  let current = element?.parentElement
  while (current) {
    if (isScrollableElement(current, axis)) {
      return current
    }
    current = current.parentElement
  }
  return null
}

function getScrollAmount(
  pointerPosition: number,
  scrollElement: HTMLElement,
  axis: 'x' | 'y',
): { amount: number; edge: ActiveEdge; start: number; end: number } {
  // Upstream derives the edge zones from the scroll element's border box.
  // That's wrong for document-level scrolling: body/html border boxes
  // routinely do NOT contain their overflowing content (viewport-height app
  // shells), so once the page is scrolled, `rect.bottom` lands far above the
  // viewport — or thousands of px off-screen — and the "edge distance" turns
  // hugely negative, firing a max-intensity scroll from a drag anywhere on
  // the page (`intensity²` is unclamped). The document's scrollport is the
  // viewport itself.
  const isDocumentScroll =
    scrollElement === document.body || scrollElement === document.documentElement

  let start: number
  let end: number
  if (isDocumentScroll) {
    start = 0
    end = axis === 'x' ? window.innerWidth : window.innerHeight
  } else {
    const rect = scrollElement.getBoundingClientRect()
    start = axis === 'x' ? Math.max(0, rect.left) : Math.max(0, rect.top)
    end =
      axis === 'x'
        ? Math.min(window.innerWidth, rect.right)
        : Math.min(window.innerHeight, rect.bottom)
  }

  const distanceFromStart = pointerPosition - start
  const distanceFromEnd = end - pointerPosition

  if (distanceFromStart < threshold) {
    const intensity = 1 - distanceFromStart / threshold
    return { amount: -maxSpeed * intensity * intensity, edge: 'start', start, end }
  } else if (distanceFromEnd < threshold) {
    const intensity = 1 - distanceFromEnd / threshold
    return { amount: maxSpeed * intensity * intensity, edge: 'end', start, end }
  }

  return { amount: 0, edge: null, start, end }
}

/**
 * Deliberate divergence from upstream: only auto-scroll while more of the
 * group lies hidden beyond the edge being scrolled toward. Upstream scrolls
 * the scrollable ancestor whenever the pointer nears its edge — for a small,
 * fully visible list on a long document that drags the page to its end even
 * though scrolling cannot reveal anything useful (the scroll-compensation
 * feedback loop then sustains it without pointer movement). Scrolling is
 * only useful while it can bring hidden group content into the scrollport.
 */
function canRevealGroupContent(
  groupElement: Element,
  axis: 'x' | 'y',
  edge: 'start' | 'end',
  visibleStart: number,
  visibleEnd: number,
): boolean {
  const groupRect = groupElement.getBoundingClientRect()
  const groupStart = axis === 'x' ? groupRect.left : groupRect.top
  const groupEnd = axis === 'x' ? groupRect.right : groupRect.bottom
  return edge === 'end' ? groupEnd > visibleEnd : groupStart < visibleStart
}

/**
 * Called on every drag move from Reorder.Item. If the pointer is in the
 * threshold zone of the scrollable ancestor's leading or trailing edge,
 * and the drag velocity points toward that edge, scrolls the ancestor by
 * `maxSpeed * intensity^2` pixels. Velocity-gated entry prevents
 * stationary drags inside the threshold zone from auto-scrolling.
 */
export interface AutoScrollSession {
  update(
    groupElement: Element | null,
    pointerPosition: number,
    axis: 'x' | 'y',
    velocity: number,
  ): void
  end(): void
}

/** Own all auto-scroll bookkeeping for one Reorder.Group drag session. */
export function createAutoScrollSession(): AutoScrollSession {
  const initialScrollLimits = new WeakMap<HTMLElement, number>()
  const activeScrollEdge = new WeakMap<HTMLElement, ActiveEdge>()
  let currentGroupElement: Element | null = null

  const end = () => {
    if (!currentGroupElement) return
    const scrollableAncestorY = findScrollableAncestor(currentGroupElement, 'y')
    const scrollableAncestorX = findScrollableAncestor(currentGroupElement, 'x')
    for (const ancestor of [scrollableAncestorY, scrollableAncestorX]) {
      if (!ancestor) continue
      activeScrollEdge.delete(ancestor)
      initialScrollLimits.delete(ancestor)
    }
    currentGroupElement = null
  }

  const update: AutoScrollSession['update'] = (groupElement, pointerPosition, axis, velocity) => {
    if (!groupElement) return

    currentGroupElement = groupElement

    const scrollableAncestor = findScrollableAncestor(groupElement, axis)
    if (!scrollableAncestor) return

    // Gesture system reports page coordinates, but getBoundingClientRect is
    // viewport-relative — subtract page scroll to align them.
    const viewportPointerPosition =
      pointerPosition - (axis === 'x' ? window.scrollX : window.scrollY)

    const {
      amount: scrollAmount,
      edge,
      start,
      end,
    } = getScrollAmount(viewportPointerPosition, scrollableAncestor, axis)

    if (edge === null || !canRevealGroupContent(groupElement, axis, edge, start, end)) {
      activeScrollEdge.delete(scrollableAncestor)
      initialScrollLimits.delete(scrollableAncestor)
      return
    }

    const currentActiveEdge = activeScrollEdge.get(scrollableAncestor)

    const isDocumentScroll =
      scrollableAncestor === document.body || scrollableAncestor === document.documentElement

    if (currentActiveEdge !== edge) {
      // Velocity-gated entry: stationary drags inside the threshold zone
      // must not start auto-scrolling.
      const shouldStart = (edge === 'start' && velocity < 0) || (edge === 'end' && velocity > 0)
      if (!shouldStart) return

      activeScrollEdge.set(scrollableAncestor, edge)

      const maxScroll =
        axis === 'x'
          ? scrollableAncestor.scrollWidth -
            (isDocumentScroll ? window.innerWidth : scrollableAncestor.clientWidth)
          : scrollableAncestor.scrollHeight -
            (isDocumentScroll ? window.innerHeight : scrollableAncestor.clientHeight)

      initialScrollLimits.set(scrollableAncestor, maxScroll)
    }

    // Cap at initial limit so virtualised content can't grow the scroll area
    // indefinitely under the pointer (upstream Bug 1).
    if (scrollAmount > 0) {
      const initialLimit = initialScrollLimits.get(scrollableAncestor)!
      const currentScroll =
        axis === 'x'
          ? isDocumentScroll
            ? window.scrollX
            : scrollableAncestor.scrollLeft
          : isDocumentScroll
            ? window.scrollY
            : scrollableAncestor.scrollTop
      if (currentScroll >= initialLimit) return
    }

    if (axis === 'x') {
      if (isDocumentScroll) {
        window.scrollBy({ left: scrollAmount })
      } else {
        scrollableAncestor.scrollLeft += scrollAmount
      }
    } else {
      if (isDocumentScroll) {
        window.scrollBy({ top: scrollAmount })
      } else {
        scrollableAncestor.scrollTop += scrollAmount
      }
    }

    return
  }

  return { update, end }
}
