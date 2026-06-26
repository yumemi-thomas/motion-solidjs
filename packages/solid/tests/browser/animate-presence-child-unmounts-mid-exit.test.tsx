import { cleanup, render } from '@solidjs/testing-library'
import { createSignal, Show } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
import { AnimatePresence, motion } from '@/components'
import { wait } from './helpers'

/**
 * Solid analog of motion-upstream issue #3243 (fixed there by PR #3707,
 * "Fix AnimatePresence stuck exit when motion child unmounts mid-exit").
 *
 * #3243: an AnimatePresence child begins exiting while it still holds a
 * registered motion component, then re-renders and drops that motion
 * component. React's PresenceChild counts registered children, so it had
 * to detect that the last one unregistered and fire `onExitComplete`
 * anyway — otherwise the wrapper stayed in the DOM forever.
 *
 * That trigger is not reachable the same way in this port: when the
 * branch holding an exiting child flips, Solid disposes that branch's
 * reactive owner while the transition group retains the rendered DOM, so
 * the inner <Show> below is frozen and the motion child cannot unmount
 * itself mid-exit — it stays mounted and drives the exit to completion.
 * The port also has no counting map; `onExitComplete` is gated on
 * `Promise.all` of the exit closures collected in `beforeUnmount`.
 *
 * This test pins the user-visible contract regardless of that internal
 * detail: an exit triggered while an inner signal also tries to drop the
 * motion child must still resolve — the wrapper is removed and
 * `onExitComplete` fires exactly once (never stuck, never double).
 */

afterEach(() => cleanup())

describe('AnimatePresence child unmounts mid-exit (#3243)', () => {
  it('resolves the exit exactly once when an inner signal drops the motion child', async () => {
    const [visible, setVisible] = createSignal(true)
    const [hasMotion, setHasMotion] = createSignal(true)
    let exitCompleteCount = 0

    render(() => (
      <AnimatePresence onExitComplete={() => (exitCompleteCount += 1)}>
        <Show when={visible()}>
          <div id="wrapper">
            <Show when={hasMotion()} fallback={<div id="closed">closed</div>}>
              <motion.div id="motion" exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
            </Show>
          </div>
        </Show>
      </AnimatePresence>
    ))

    await wait(50)
    expect(document.getElementById('motion')).not.toBeNull()

    // Trigger exit: the transition group holds the wrapper while the
    // motion child runs its exit.
    setVisible(false)
    await wait(20)
    expect(document.getElementById('wrapper'), 'wrapper held during exit').not.toBeNull()

    // Inner signal attempts to drop the only motion child mid-exit — the
    // shape that strands React's PresenceChild in #3243.
    setHasMotion(false)

    // Exit must still resolve: wrapper removed, onExitComplete fired once.
    await wait(500)

    expect(document.getElementById('wrapper'), 'wrapper removed after exit').toBeNull()
    expect(exitCompleteCount, 'onExitComplete fired exactly once').toBe(1)
  })
})
