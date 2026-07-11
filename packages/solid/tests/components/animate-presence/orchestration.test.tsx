import { cleanup, render } from '@solidjs/testing-library'
import { motionValue, type MotionValue, type Variants } from 'motion-dom'
import { createSignal, flush, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { afterEach, describe, expect, it } from 'vitest'
import { AnimatePresence, motion } from '@/components'
import { delay } from '#tests/utils'

afterEach(() => cleanup())

// Port of upstream AnimatePresence.test.tsx — exit orchestration slice
// (nested exits, when: afterChildren on exit, cancelled/re-added exits,
// mode="wait" exclusivity, and exit variant propagation). Upstream drives
// state with React's `rerender`; the Solid equivalent uses `createSignal`
// + `<Show>` and commits writes with `flush()` / `await delay(...)`.

describe('AnimatePresence — exit orchestration', () => {
  it('allows nested exit animations', async () => {
    const opacity = motionValue(0)
    const [open, setOpen] = createSignal(true)

    render(() => (
      <AnimatePresence>
        <Show when={open()}>
          <motion.div exit={{ x: 100 }}>
            <motion.div
              animate={{ opacity: 0.9 }}
              style={{ opacity }}
              exit={{ opacity: 0.1 }}
              transition={{ type: false }}
            />
          </motion.div>
        </Show>
      </AnimatePresence>
    ))

    await delay(50)
    expect(opacity.get()).toBe(0.9)

    setOpen(false)
    await delay(50)
    expect(opacity.get()).toBe(0.1)
  })

  it('fires `when: afterChildren` correctly on exit', async () => {
    const variants = {
      visible: { opacity: 1 },
      hidden: { opacity: 0 },
    }
    const parentExitUpdates: unknown[] = []
    let exitStarted = false
    let exitCompleted = false
    const [visible, setVisible] = createSignal(true)

    const { container } = render(() => (
      <AnimatePresence>
        <Show when={visible()}>
          <motion.div
            initial={false}
            animate="visible"
            exit="hidden"
            transition={{ duration: 0.2, when: 'afterChildren' }}
            variants={variants}
            onUpdate={(v) => {
              if (exitStarted) parentExitUpdates.push(v)
            }}
            onAnimationComplete={() => {
              if (exitStarted) exitCompleted = true
            }}
          >
            <motion.div variants={variants} transition={{ type: false }} />
          </motion.div>
        </Show>
      </AnimatePresence>
    ))

    await delay(60)
    exitStarted = true
    setVisible(false)

    await delay(500)
    // The parent tween ran after the (instant) child exit — multiple frames
    // of opacity output, then completion, then removal.
    expect(exitCompleted).toBe(true)
    expect(parentExitUpdates.length).toBeGreaterThan(1)
    expect(container.firstChild).toBeFalsy()
  })

  it("animates a component back in if it's re-added before it has animated out", async () => {
    const [visible, setVisible] = createSignal(true)

    const { container } = render(() => (
      <AnimatePresence>
        <Show when={visible()}>
          <motion.div
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.1 }}
          />
        </Show>
      </AnimatePresence>
    ))

    await delay(50)
    setVisible(false)
    // Mid-exit (duration is 100ms) — re-add the child.
    await delay(50)
    setVisible(true)

    await delay(250)
    const children = container.querySelectorAll('div')
    expect(children.length).toBe(1)
    expect(children[0].style.opacity).toBe('1')
  })

  it('animates a component out after having an animation cancelled', async () => {
    // Upstream keeps a single React element across the cancel/re-add cycle,
    // so one motionValue spans the whole test. Solid's <Show> mints a fresh
    // element per re-entry, so each generation gets its own motionValue and
    // we track the latest one.
    const generations: MotionValue<number>[] = []
    function Item() {
      const opacity = motionValue(1)
      generations.push(opacity)
      return <motion.div exit={{ opacity: 0 }} transition={{ duration: 0.1 }} style={{ opacity }} />
    }

    const [visible, setVisible] = createSignal(true)

    const { container } = render(() => (
      <AnimatePresence>
        <Show when={visible()}>
          <Item />
        </Show>
      </AnimatePresence>
    ))

    await delay(20)
    // Start an exit, cancel it by re-adding, then exit for real.
    setVisible(false)
    flush()
    setVisible(true)
    await delay(10)
    setVisible(false)

    // Mid-flight — the final exit is running.
    await delay(50)
    const opacity = generations[generations.length - 1]
    expect(opacity.get()).not.toBe(1)
    expect(opacity.get()).not.toBe(0)

    // Past the exit duration — everything should be removed.
    await delay(300)
    expect(container.firstChild).toBeFalsy()
  })

  it('fast animations with wait render the child content correctly', async () => {
    const [key, setKey] = createSignal('0')

    const { container } = render(() => (
      <AnimatePresence mode="wait">
        <Show when={key()} keyed>
          {(i) => (
            <motion.div
              initial={false}
              data-testid={i}
              exit={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.1 }}
            >
              {i}
            </motion.div>
          )}
        </Show>
      </AnimatePresence>
    ))

    await delay(50)
    setKey('1')
    await delay(50)
    setKey('2')

    // Wait for the exit animations to settle, then check the DOM again.
    await delay(250)
    const latest = container.querySelector('[data-testid="2"]')
    expect(latest).toBeTruthy()
    expect(latest?.textContent).toBe('2')
  })

  it('exit propagates through variants', async () => {
    const variants: Variants = {
      enter: { opacity: 1, transition: { type: false } },
      exit: { opacity: 0, transition: { type: false } },
    }
    const opacity = motionValue(1)
    const [visible, setVisible] = createSignal(true)

    render(() => (
      <AnimatePresence>
        <Show when={visible()}>
          <motion.div initial="enter" animate="enter" exit="exit" variants={variants}>
            <motion.div variants={variants}>
              <motion.div variants={variants} style={{ opacity }} />
            </motion.div>
          </motion.div>
        </Show>
      </AnimatePresence>
    ))

    await delay(50)
    setVisible(false)
    await delay(100)

    // The exit variant label reached the variant grandchild.
    expect(opacity.get()).toBe(0)
  })

  it("only renders one child at a time in mode='wait'", async () => {
    const [key, setKey] = createSignal('0')

    const { container } = render(() => (
      <AnimatePresence mode="wait">
        <Show when={key()} keyed>
          {(i) => (
            <motion.div
              data-testid={i}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.1 }}
            />
          )}
        </Show>
      </AnimatePresence>
    ))

    await delay(50)
    setKey('1')
    flush()
    // Exclusivity holds immediately after the switch (old child exiting alone)…
    expect(container.childElementCount).toBeLessThanOrEqual(1)

    // …mid-exit…
    await delay(30)
    expect(container.childElementCount).toBe(1)

    // …and after another rapid switch once the first exit has settled.
    await delay(150)
    setKey('2')
    flush()
    expect(container.childElementCount).toBe(1)
  })

  it('exit variants are triggered with `AnimatePresence.custom` throughout the tree', async () => {
    const variants: Variants = {
      enter: { x: 0, transition: { type: false } },
      exit: (i: number) => ({ x: i * 100, transition: { type: false } }),
    }
    const xParent = motionValue(0)
    const xChild = motionValue(0)

    function CustomComponent(props: {
      x: MotionValue<number>
      initial?: string
      animate?: string
      exit?: string
      children?: JSX.Element
    }) {
      return (
        <motion.div
          custom={1}
          variants={variants}
          style={{ x: props.x }}
          initial={props.initial}
          animate={props.animate}
          exit={props.exit}
        >
          {props.children}
        </motion.div>
      )
    }

    const [visible, setVisible] = createSignal(true)
    render(() => (
      <AnimatePresence custom={2}>
        <Show when={visible()}>
          <CustomComponent x={xParent} initial="exit" animate="enter" exit="exit">
            <CustomComponent x={xChild} />
          </CustomComponent>
        </Show>
      </AnimatePresence>
    ))

    await delay(50)
    setVisible(false)
    await delay(100)

    // The Presence-level custom (2) overrides the element-level custom (1)
    // when resolving exit variants, for the whole tree.
    expect([xParent.get(), xChild.get()]).toEqual([200, 200])
  })
})
