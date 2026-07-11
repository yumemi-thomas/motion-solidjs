import { cleanup, render } from '@solidjs/testing-library'
import { motionValue } from 'motion-dom'
import { createSignal, flush, Show } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
import { AnimatePresence, motion } from '@/components'
import { delay } from '#tests/utils'

afterEach(() => cleanup())

// Port of upstream AnimatePresence.test.tsx — rapid key-switch slice.
// Upstream drives keys via React `rerender`; the Solid equivalent switches
// a keyed `<Show>` signal and commits each step with `flush()` before the
// previous exit animation has completed.

// Dynamic-custom variants used by the rapid switch tests (mirrors upstream).
const dynamicVariants = {
  enter: (custom: string) => ({
    ...(custom === 'fade' ? { opacity: 0 } : { x: -100 }),
    transition: { duration: 0.1 },
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.1 },
  },
  exit: (custom: string) => ({
    ...(custom === 'fade' ? { opacity: 0 } : { x: 100 }),
    transition: { duration: 0.1 },
  }),
}

const items = [
  { id: 'a', transition: 'fade' },
  { id: 'b', transition: 'slide' },
  { id: 'c', transition: 'fade' },
  { id: 'd', transition: 'slide' },
]

describe('AnimatePresence — rapid key switches', () => {
  it('removes exiting children during rapid key switches', async () => {
    const [active, setActive] = createSignal(0)

    const { container } = render(() => (
      <AnimatePresence custom={items[active()].transition}>
        <Show when={items[active()]} keyed>
          {(item) => (
            <motion.div
              data-testid={item.id}
              variants={dynamicVariants}
              initial="enter"
              animate="center"
              exit="exit"
              custom={item.transition}
            />
          )}
        </Show>
      </AnimatePresence>
    ))

    await delay(20)

    // Rapidly switch through all items before exits can finish.
    setActive(1)
    await delay(0)
    setActive(2)
    await delay(0)
    setActive(3)

    // Wait for all exit animations to complete.
    await delay(500)

    // Only the last item should remain.
    expect(container.childElementCount).toBe(1)
    expect(container.querySelector('[data-testid="d"]')).toBeTruthy()
  })

  it('fires onExitComplete during rapid key switches', async () => {
    let exitCompleteCount = 0
    const [active, setActive] = createSignal(0)

    render(() => (
      <AnimatePresence
        custom={items[active()].transition}
        onExitComplete={() => {
          exitCompleteCount++
        }}
      >
        <Show when={items[active()]} keyed>
          {(item) => (
            <motion.div
              variants={dynamicVariants}
              initial="enter"
              animate="center"
              exit="exit"
              custom={item.transition}
            />
          )}
        </Show>
      </AnimatePresence>
    ))

    await delay(20)

    setActive(1)
    await delay(0)
    setActive(2)
    await delay(0)
    setActive(3)

    await delay(500)

    expect(exitCompleteCount).toBeGreaterThan(0)
  })

  it("does not get stuck when rapidly alternating keys in mode='wait'", async () => {
    // Upstream reproduction (#3141): a loading/loaded pattern flips the key
    // twice per selection (loading-N → document-N) and batches several
    // selections back to back. The Solid equivalent replays the same key
    // sequence, committing each write before the previous exit settles.
    const [contentKey, setContentKey] = createSignal('loading-0')

    const { container } = render(() => (
      <AnimatePresence mode="wait">
        <Show when={contentKey()} keyed>
          {(key) => (
            <motion.div
              data-testid="content"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.1 }}
            >
              {key}
            </motion.div>
          )}
        </Show>
      </AnimatePresence>
    ))

    for (const key of [
      'document-0',
      'loading-1',
      'document-1',
      'loading-2',
      'document-2',
      'loading-3',
      'document-3',
      'loading-4',
      'document-4',
    ]) {
      setContentKey(key)
      flush()
    }

    // Wait for all state changes and exit animations to settle.
    await delay(1000)

    const content = container.querySelector('[data-testid="content"]')
    expect(content?.textContent).toContain('document-')
    // Should NOT be stuck on a "loading-" key.
    expect(content?.textContent).not.toContain('loading-')
  })

  it("shows the latest child after rapid key switches in mode='wait'", async () => {
    const [key, setKey] = createSignal('0')

    const { container } = render(() => (
      <AnimatePresence mode="wait">
        <Show when={key()} keyed>
          {(i) => (
            <motion.div
              data-testid="content"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.1 }}
            >
              {i}
            </motion.div>
          )}
        </Show>
      </AnimatePresence>
    ))

    await delay(20)

    // Rapidly switch keys without waiting for exit animations.
    setKey('1')
    flush()
    setKey('2')
    flush()
    setKey('3')
    flush()

    // Wait for exit animations to complete.
    await delay(500)

    // Only the last item should remain.
    expect(container.childElementCount).toBe(1)
    expect(container.querySelector('[data-testid="content"]')?.textContent).toBe('3')
  })

  it('re-entering child with object-form initial resets to initial values', async () => {
    const opacity = motionValue(1)
    const opacityChanges: number[] = []
    opacity.on('change', (v) => {
      opacityChanges.push(v)
    })

    // Child "a" exits slowly (10s), child "b" exits instantly (type: false).
    // After removing both, b's exit is complete but a's isn't, so b's DOM
    // sticks around. Re-adding b is a genuine re-entry after a completed
    // exit — it must reset to its object-form initial (opacity: 0.5) rather
    // than staying at the exited value (0).
    const [showA, setShowA] = createSignal(true)
    const [showB, setShowB] = createSignal(true)

    render(() => (
      <AnimatePresence>
        <Show when={showA()}>
          <motion.div
            initial={{ x: 0 }}
            animate={{ x: 100 }}
            exit={{ x: -100 }}
            transition={{ duration: 10 }}
          />
        </Show>
        <Show when={showB()}>
          <motion.div
            initial={{ opacity: 0.5 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ opacity }}
            transition={{ type: false }}
          />
        </Show>
      </AnimatePresence>
    ))

    await delay(50)

    setShowA(false)
    setShowB(false)
    await delay(50)

    expect(opacity.get()).toBe(0)

    opacityChanges.length = 0
    setShowB(true)
    await delay(50)

    expect(opacityChanges.length).toBeGreaterThan(0)
    expect(opacityChanges[0]).toBe(0.5)
  })
})

describe('AnimatePresence — mode switching', () => {
  it("switching mode from wait to popLayout doesn't break", async () => {
    const opacity = motionValue(0)
    const [mode, setMode] = createSignal<'wait' | 'popLayout'>('wait')

    render(() => (
      <AnimatePresence mode={mode()}>
        <motion.div animate={{ opacity: 1 }} transition={{ type: false }} style={{ opacity }} />
      </AnimatePresence>
    ))

    await delay(50)
    expect(opacity.get()).toBe(1)

    setMode('popLayout')
    await delay(50)
    expect(opacity.get()).toBe(1)
  })

  it("switching mode from popLayout to wait doesn't break", async () => {
    const opacity = motionValue(0)
    const [mode, setMode] = createSignal<'wait' | 'popLayout'>('popLayout')

    render(() => (
      <AnimatePresence mode={mode()}>
        <motion.div animate={{ opacity: 1 }} transition={{ type: false }} style={{ opacity }} />
      </AnimatePresence>
    ))

    await delay(50)
    expect(opacity.get()).toBe(1)

    setMode('wait')
    await delay(50)
    expect(opacity.get()).toBe(1)
  })
})
