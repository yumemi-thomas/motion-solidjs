const MAX_CONNECTION_FRAMES = 60

type ConnectionWatch = {
  element: () => Element | null
  frames: number
  ready: VoidFunction
  abandoned: VoidFunction
}

const pending = new Set<ConnectionWatch>()
let scheduledFrame: number | undefined

function scheduleFrame() {
  if (scheduledFrame !== undefined || pending.size === 0) return
  scheduledFrame = requestAnimationFrame(flushFrame)
}

function flushFrame() {
  scheduledFrame = undefined

  for (const watch of pending) {
    const element = watch.element()
    if (!element) {
      pending.delete(watch)
      watch.abandoned()
    } else if (element.isConnected || ++watch.frames > MAX_CONNECTION_FRAMES) {
      pending.delete(watch)
      watch.ready()
    }
  }

  scheduleFrame()
}

/**
 * Register one disconnected element with the shared document-connection poll.
 * Each registration keeps its own 60-frame deadline while the module owns a
 * single requestAnimationFrame chain for the whole document.
 */
export function waitForConnection(
  element: () => Element | null,
  ready: VoidFunction,
  abandoned: VoidFunction,
): VoidFunction | undefined {
  if (typeof requestAnimationFrame === 'undefined') {
    ready()
    return undefined
  }

  const watch: ConnectionWatch = { element, frames: 0, ready, abandoned }
  pending.add(watch)
  scheduleFrame()

  return () => {
    pending.delete(watch)
    if (pending.size === 0 && scheduledFrame !== undefined) {
      cancelAnimationFrame(scheduledFrame)
      scheduledFrame = undefined
    }
  }
}
