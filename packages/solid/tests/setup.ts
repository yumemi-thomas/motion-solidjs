import { afterEach, beforeEach } from 'vitest'
import { DEV } from 'solid-js'
import { cleanup } from '@solidjs/testing-library'
import {
  type DiagnosticEvent,
  describeDiagnosticEvents,
  isAllowedDiagnostic,
} from './utils/diagnostics'

// jsdom doesn't implement IntersectionObserver, ResizeObserver, matchMedia,
// scrollTo, or a PointerEvent that carries pointer-specific props (happy-dom
// did). Provide inert defaults so tests that don't specifically exercise them
// don't crash; tests that need real behavior override per-test.

// Mirror framer-motion's jest.setup: jsdom's native PointerEvent doesn't
// preserve isPrimary/pointerType/button (so motion-dom's isPrimaryPointer
// rejects the event and gestures never activate). Replace the class so every
// `new PointerEvent(...)` — in tests and inside motion-dom — carries them.
const pointerEventProps = ['isPrimary', 'pointerType', 'button'] as const
class PointerEventFake extends Event {
  constructor(type: string, props?: Record<string, unknown>) {
    super(type, props as EventInit)
    if (!props) return
    for (const prop of pointerEventProps) {
      if (props[prop] != null) (this as Record<string, unknown>)[prop] = props[prop]
    }
  }
}
;(globalThis as unknown as { PointerEvent: typeof PointerEvent }).PointerEvent =
  PointerEventFake as unknown as typeof PointerEvent

if (!('scrollTo' in globalThis)) {
  ;(globalThis as unknown as { scrollTo: () => void }).scrollTo = () => {}
}

// jsdom's requestAnimationFrame runs on a ~16ms timer, slower than happy-dom's
// near-immediate rAF that these tests were tuned for — so motion-dom's
// frame-scheduled value writes don't land within the tests' short `delay(...)`
// waits. Drive rAF on the macrotask queue so frames fire promptly (still async,
// one callback per tick — no sync-recursion hazard) to match happy-dom timing.
{
  let nextId = 1
  const timers = new Map<number, ReturnType<typeof setTimeout>>()
  ;(
    globalThis as unknown as { requestAnimationFrame: typeof requestAnimationFrame }
  ).requestAnimationFrame = ((cb: FrameRequestCallback) => {
    const id = nextId++
    timers.set(
      id,
      setTimeout(() => {
        timers.delete(id)
        cb(performance.now())
      }, 0),
    )
    return id
  }) as typeof requestAnimationFrame
  ;(
    globalThis as unknown as { cancelAnimationFrame: typeof cancelAnimationFrame }
  ).cancelAnimationFrame = ((id: number) => {
    const t = timers.get(id)
    if (t) {
      clearTimeout(t)
      timers.delete(id)
    }
  }) as typeof cancelAnimationFrame
}

class MockIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return []
  }
  root = null
  rootMargin = ''
  thresholds = []
}
;(
  globalThis as unknown as { IntersectionObserver: typeof IntersectionObserver }
).IntersectionObserver ??= MockIntersectionObserver as unknown as typeof IntersectionObserver

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
;(globalThis as unknown as { ResizeObserver: typeof ResizeObserver }).ResizeObserver ??=
  MockResizeObserver as unknown as typeof ResizeObserver

if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}

// ---------------------------------------------------------------------------
// GLOBAL DIAGNOSTICS GUARD — always on, every test, no opt-out.
//
// Zero-tolerance: any non-allowlisted Solid 2.0 diagnostic is a bug. A
// STRICT_READ_UNTRACKED warning means a future state change silently won't
// propagate. Error-severity diagnostics already throw; warning-severity ones
// (STRICT_READ_UNTRACKED, NO_OWNER_*, …) only LOG, so without this guard they
// slip through silently. We subscribe for the duration of EACH test and fail
// it in afterEach if any fired. The only escape hatch is the allowlist in
// tests/utils/diagnostics-allowlist.ts. Requires the solid-js dev build (the
// `development` resolve condition + dev defines in vite.config.ts).
// ---------------------------------------------------------------------------
let collectedDiagnostics: DiagnosticEvent[] = []
let unsubscribeDiagnostics: (() => void) | undefined

beforeEach(() => {
  collectedDiagnostics = []
  if (DEV === undefined) return
  unsubscribeDiagnostics = DEV.diagnostics.subscribe((event: DiagnosticEvent) => {
    if (!isAllowedDiagnostic(event.code)) collectedDiagnostics.push(event)
  })
})

afterEach(() => {
  // Unmount first so cleanup-time diagnostics (e.g. onCleanup misuse) are caught.
  cleanup()
  unsubscribeDiagnostics?.()
  unsubscribeDiagnostics = undefined

  const events = collectedDiagnostics
  collectedDiagnostics = []

  if (events.length > 0) {
    throw new Error(
      `Test emitted ${events.length} unexpected Solid diagnostic(s). ` +
        `Fix the reactive-graph misuse (move untracked reads into a memo/JSX), ` +
        `or add the code to the allowlist with justification:\n${describeDiagnosticEvents(events)}`,
    )
  }
})
