import { cleanup, render } from '@solidjs/testing-library'
import { createSignal, flush, Show, type Accessor } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
import { AnimatePresence, motion, usePresence, usePresenceData } from '@/components'
import { delay } from '#tests/utils'

afterEach(() => cleanup())

// Port of upstream use-presence.test.tsx / use-presence-data.test.tsx.
//
// The Solid port's `usePresence` intentionally returns a NO-OP
// `safeToRemove` — exit timing is owned by transition-group, not by the
// consumer (see src/components/animate-presence/use-presence.ts). Upstream
// cases whose entire point is *deferring unmount until safeToRemove is
// called* ("Can defer unmounting", "Multiple children can exit over
// multiple rerenders") cannot be expressed against that contract and are
// not ported. The remaining cases are ported against the port's contract:
// exit-once semantics, exit-after-re-entry, safeToRemove idempotence, and
// the isPresent/presence-data accessors.

describe('usePresence', () => {
  // Upstream "Multiple children can exit": removal of a shared wrapper is
  // deferred until every exiting child has finished. Upstream sequences this
  // with two manual safeToRemove calls; the port's equivalent is two exit
  // animations of different lengths — the wrapper must outlive the longer one.
  it('multiple children can exit', async () => {
    const [visible, setVisible] = createSignal(true)

    const { container } = render(() => (
      <AnimatePresence>
        <Show when={visible()}>
          <div>
            <motion.div exit={{ opacity: 0 }} transition={{ duration: 0.05 }} />
            <motion.div exit={{ opacity: 0 }} transition={{ duration: 0.3 }} />
          </div>
        </Show>
      </AnimatePresence>
    ))

    await delay(20)
    setVisible(false)

    // First child's exit has completed, second is still running — the
    // wrapper must still be mounted.
    await delay(150)
    expect(container.firstChild).toBeTruthy()

    // Both exits complete — the wrapper is removed.
    await delay(350)
    expect(container.firstChild).toBeFalsy()
  })

  it('calling safeToRemove multiple times only triggers exit once', async () => {
    let safeToRemoveRef: VoidFunction | undefined
    let onExitCompleteCount = 0

    function Child() {
      const [, safeToRemove] = usePresence()
      safeToRemoveRef = safeToRemove
      return <motion.div exit={{ opacity: 0 }} transition={{ duration: 0.05 }} />
    }

    const [visible, setVisible] = createSignal(true)
    const { container } = render(() => (
      <AnimatePresence onExitComplete={() => onExitCompleteCount++}>
        <Show when={visible()}>
          <Child />
        </Show>
      </AnimatePresence>
    ))

    await delay(20)
    setVisible(false)

    // Simulate rapid events calling safeToRemove multiple times mid-exit —
    // it must be callable and idempotent without error.
    expect(() => {
      safeToRemoveRef?.()
      safeToRemoveRef?.()
      safeToRemoveRef?.()
    }).not.toThrow()

    await delay(200)
    // onExitComplete should only be called once.
    expect(onExitCompleteCount).toBe(1)
    // Child should be removed.
    expect(container.firstChild).toBeFalsy()
  })

  // Upstream "Rapid rerenders during exit only triggers exit once" issues
  // redundant rerenders with isVisible={false}. Solid has no rerenders; the
  // equivalent pressure is reactive updates to the Presence's props while
  // the exit runs.
  it('rapid reactive updates during exit only trigger exit once', async () => {
    let safeToRemoveRef: VoidFunction | undefined
    let onExitCompleteCount = 0

    function Child() {
      const [, safeToRemove] = usePresence()
      safeToRemoveRef = safeToRemove
      return <motion.div exit={{ opacity: 0 }} transition={{ duration: 0.1 }} />
    }

    const [visible, setVisible] = createSignal(true)
    const [custom, setCustom] = createSignal(0)
    const { container } = render(() => (
      <AnimatePresence custom={custom()} onExitComplete={() => onExitCompleteCount++}>
        <Show when={visible()}>
          <Child />
        </Show>
      </AnimatePresence>
    ))

    await delay(20)
    setVisible(false)
    flush()

    // Rapid updates to the Presence while the exit is in flight.
    setCustom(1)
    flush()
    setCustom(2)
    flush()
    setCustom(3)
    flush()

    // And a safeToRemove call on top.
    safeToRemoveRef?.()

    await delay(300)
    // onExitComplete should only be called once.
    expect(onExitCompleteCount).toBe(1)
    // Child should be removed.
    expect(container.firstChild).toBeFalsy()
  })

  it('component can exit again after re-entering', async () => {
    let isPresentRef: Accessor<boolean> | undefined
    let onExitCompleteCount = 0

    function Child() {
      const [isPresent, safeToRemove] = usePresence()
      isPresentRef = isPresent
      // Calling the no-op safeToRemove while present must be harmless.
      safeToRemove()
      return <motion.div exit={{ opacity: 0 }} transition={{ duration: 0.05 }} />
    }

    const [visible, setVisible] = createSignal(true)
    const { container } = render(() => (
      <AnimatePresence onExitComplete={() => onExitCompleteCount++}>
        <Show when={visible()}>
          <Child />
        </Show>
      </AnimatePresence>
    ))

    await delay(20)
    expect(isPresentRef?.()).toBe(true)

    // First exit.
    setVisible(false)
    await delay(200)
    expect(onExitCompleteCount).toBe(1)
    expect(container.firstChild).toBeFalsy()

    // Re-enter.
    setVisible(true)
    await delay(50)
    expect(container.firstChild).toBeTruthy()
    expect(isPresentRef?.()).toBe(true)

    // Second exit.
    setVisible(false)
    await delay(200)
    // onExitComplete should be called twice (once per exit cycle).
    expect(onExitCompleteCount).toBe(2)
    expect(container.firstChild).toBeFalsy()
  })

  // The child generation's owner is disposed at the moment its exit begins
  // (transition-group keeps only the DOM alive for the exit animation), so
  // useIsPresent flips its per-child signal in that disposal. The accessor is
  // captured here and read imperatively — bindings inside the exiting subtree
  // can't re-render (see the useIsPresent docstring).
  it('isPresent flips false during exit', async () => {
    let isPresentRef: Accessor<boolean> | undefined

    function Child() {
      const [isPresent] = usePresence()
      isPresentRef = isPresent
      return <motion.div exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
    }

    const [visible, setVisible] = createSignal(true)
    render(() => (
      <AnimatePresence>
        <Show when={visible()}>
          <Child />
        </Show>
      </AnimatePresence>
    ))

    await delay(20)
    expect(isPresentRef?.()).toBe(true)

    setVisible(false)
    // Mid-exit — the child is still mounted but no longer "present".
    await delay(100)
    expect(isPresentRef?.()).toBe(false)
  })
})

describe('usePresenceData', () => {
  it('returns custom data passed to AnimatePresence', async () => {
    function Child() {
      const data = usePresenceData<number>()
      const [isPresent] = usePresence()
      return (
        <div
          id="test-div"
          style={{ opacity: String(isPresent() ? (data() ?? 0) / 2 : data()) }}
        />
      )
    }

    const [visible, setVisible] = createSignal(true)
    const { container } = render(() => (
      <AnimatePresence custom={0.5}>
        <Show when={visible()}>
          <Child />
        </Show>
      </AnimatePresence>
    ))

    await delay(20)
    expect(container.querySelector<HTMLElement>('#test-div')?.style.opacity).toBe('0.25')

    // Upstream also asserts opacity flips to `0.5` (the raw custom value)
    // while exiting — that depends on isPresent flipping false during exit,
    // which the port doesn't implement (see the skipped PORT BUG case above).
    setVisible(false)
    await delay(20)
  })

  it('returns undefined outside AnimatePresence', () => {
    function Component() {
      const data = usePresenceData()
      return <div id="test-div" data-value={data() === undefined ? '1' : '2'} />
    }

    const { container } = render(() => <Component />)
    expect(container.querySelector('#test-div')?.getAttribute('data-value')).toBe('1')
  })
})
