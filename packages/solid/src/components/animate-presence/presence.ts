import type { PresenceContextProps } from 'motion-dom'
import { createRenderEffect, createSignal, onCleanup, onSettled } from 'solid-js'
import { createContext } from '@/utils'

export interface PresenceChildLifecycle {
  snapshot(isPresent: boolean): void
  exit(): Promise<void>
  enter(): void
}

/**
 * Per-Presence registry value supplied to descendant motion children.
 *
 * Each `<motion.*>` inside an `<AnimatePresence>` boundary registers one
 * lifecycle during attach. The orchestrator snapshots matching descendants,
 * runs their exits in parallel, and replays one-shot entries after mount.
 */
export interface PresenceContext {
  initial?: boolean
  custom?: any
  motionDomPresenceContext?: PresenceContextProps
  /**
   * Register a motion child lifecycle. Returns the cleanup used for ordinary
   * unmounts; Presence-driven exits remove registrations after they settle.
   */
  register?: (element: Element, lifecycle: PresenceChildLifecycle) => () => void
}

interface PresenceOrchestratorProps {
  initial?: boolean
  custom?: unknown
  onExitComplete?: VoidFunction
}

interface PresenceRootLifecycle {
  beforeExit?(root: Element): void
  afterExit?(root: Element): void
}

export interface PresenceOrchestrator extends PresenceContext {
  enter(root: Element): void
  exit(root: Element): Promise<void>
}

interface PresenceChildRegistration {
  lifecycle: PresenceChildLifecycle
  enterPending: boolean
}

function collectSubtreeChildren(
  root: Element,
  children: Map<Element, PresenceChildRegistration>,
): Array<[Element, PresenceChildRegistration]> {
  const result: Array<[Element, PresenceChildRegistration]> = []
  for (const entry of children) {
    if (entry[0] === root || root.contains(entry[0])) result.push(entry)
  }
  return result
}

/** Own registration and enter/exit ordering for one AnimatePresence tree. */
export function createPresenceOrchestrator(
  props: PresenceOrchestratorProps,
  rootLifecycle: PresenceRootLifecycle = {},
): PresenceOrchestrator {
  const children = new Map<Element, PresenceChildRegistration>()
  const [mounted, setMounted] = createSignal(false)
  let latestOnExitComplete: VoidFunction | undefined

  createRenderEffect(
    () => props.onExitComplete,
    (onExitComplete) => {
      latestOnExitComplete = onExitComplete
    },
  )

  const motionDomPresenceContext: PresenceContextProps = {
    id: '0',
    isPresent: true,
    register: () => () => {},
    get initial(): false | undefined {
      if (mounted()) return undefined
      return props.initial === false ? false : undefined
    },
    get custom() {
      return props.custom
    },
  }

  const orchestrator: PresenceOrchestrator = {
    get initial() {
      if (mounted()) return undefined
      return props.initial
    },
    get custom() {
      return props.custom
    },
    motionDomPresenceContext,
    register(element, lifecycle) {
      children.set(element, { lifecycle, enterPending: true })
      return () => children.delete(element)
    },
    enter(root) {
      // transition-group enters before the new subtree finishes registering.
      queueMicrotask(() => {
        for (const [, registration] of collectSubtreeChildren(root, children)) {
          if (!registration.enterPending) continue
          registration.enterPending = false
          registration.lifecycle.enter()
        }
      })
    },
    async exit(root) {
      const exiting = collectSubtreeChildren(root, children)
      if (exiting.length === 0) {
        latestOnExitComplete?.()
        return
      }

      // Capture every child before popLayout mutates layout flow.
      for (const [, registration] of exiting) registration.lifecycle.snapshot(false)
      rootLifecycle.beforeExit?.(root)
      await Promise.all(exiting.map(([, registration]) => registration.lifecycle.exit()))
      for (const [element] of exiting) children.delete(element)
      rootLifecycle.afterExit?.(root)
      latestOnExitComplete?.()
    },
  }

  provideAnimatePresence(orchestrator)
  onSettled(() => {
    setMounted(true)
  })
  onCleanup(() => children.clear())
  return orchestrator
}

export const [injectAnimatePresence, provideAnimatePresence] =
  createContext<PresenceContext>('AnimatePresenceContext')
