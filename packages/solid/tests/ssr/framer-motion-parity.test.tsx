import { motionValue } from 'motion-dom'
import { renderToString } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { describe, expect, it } from 'vitest'
import { AnimatePresence, Reorder, motion } from '@/components'

// Ported from framer-motion's packages/framer-motion/src/motion/__tests__/ssr.test.tsx
// — the cases NOT already covered by render.test.tsx (which has the smoke,
// tabindex, initial-variant-style, style-MotionValue-alone and initial={false}
// cases). Assertions preserve framer-motion's expected style/attribute VALUES;
// the surrounding HTML is matched with `toContain`/regex rather than byte-exact
// `.toBe` because Solid's renderToString adds a `data-hk` hydration key and may
// preserve camelCase style keys — neither of which changes the motion behavior
// under test. `it.fails` marks behaviors framer-motion has that this library
// does not yet match (verified against framer source + a live render).

describe('SSR parity (framer-motion) — transform composition', () => {
  // framer: '<div style="transform:translateX(100px) translateY(200px)"></div>'
  it('composes an initial variant value with a style MotionValue into one transform', () => {
    const y = motionValue(200)
    const html = renderToString(() => (
      <AnimatePresence>
        <motion.div initial={{ x: 100 }} animate={{ x: 50 }} style={{ y }} exit={{ x: 0 }} />
      </AnimatePresence>
    ))
    expect(html).toContain('translateX(100px)')
    expect(html).toContain('translateY(200px)')
  })

  // framer: initial wins over a same-key style value → translateX(100px)
  it('initial overrides a static style value on the same key', () => {
    const html = renderToString(() => <motion.div initial={{ x: 100 }} style={{ x: 200 }} />)
    expect(html).toContain('translateX(100px)')
    expect(html).not.toContain('translateX(200px)')
  })

  // framer: '<element-test style="transform:translateX(100px) translateY(200px)"></element-test>'
  // motion.create over a non-intrinsic string tag now types its props (the
  // string overload falls back to motion-aware HTML attributes) instead of
  // collapsing to `never`, so this case no longer needs a cast.
  it('renders a custom HTML tag created via motion.create', () => {
    const y = motionValue(200)
    const CustomComponent = motion.create('element-test')
    const html = renderToString(() => (
      <AnimatePresence>
        <CustomComponent initial={{ x: 100 }} animate={{ x: 50 }} style={{ y }} exit={{ x: 0 }} />
      </AnimatePresence>
    ))
    expect(html).toContain('<element-test')
    expect(html).toContain('translateX(100px)')
    expect(html).toContain('translateY(200px)')
  })

  // framer: '<div>5</div>' — a MotionValue passed as a child renders its value
  it('renders a MotionValue child as its current value', () => {
    const html = renderToString(() => <motion.div>{motionValue(5)}</motion.div>)
    expect(html).toMatch(/>\s*5\s*</)
  })
})

describe('SSR parity (framer-motion) — SVG transform scaffolding', () => {
  // framer emits transform-origin + transform-box for transformed SVG elements
  it('emits transform-origin and transform-box for a transformed SVG element', () => {
    const html = renderToString(() => (
      <motion.circle cx={100} initial={{ strokeWidth: 10 }} style={{ x: 100 }} />
    ))
    expect(html).toContain('transform:translateX(100px)')
    expect(html).toContain('transform-origin:50% 50%')
    expect(html).toContain('transform-box:fill-box')
  })
})

describe('SSR parity (framer-motion) — known gaps vs motion/react', () => {
  // framer resolves the keyframe target (last value) when the initial animation
  // is blocked (initial={false}) → translateX(100px). (Fixed: resolveInitialValues
  // now collapses keyframe arrays.)
  it('initial={false} + keyframe animate emits the resolved keyframe', () => {
    const html = renderToString(() => (
      <motion.div initial={false} animate={{ x: [0, 100] }} style={{ x: 200 }} />
    ))
    expect(html).toContain('translateX(100px)')
  })

  // framer serializes user CSS (e.g. `background`) into inline style for SVG.
  // (Fixed: SVG branch keeps raw CSS in style instead of attributizing it.)
  it('SVG: user CSS background is serialized into inline style, not an attribute', () => {
    const cx = motionValue(100)
    const pathLength = motionValue(0.5)
    const html = renderToString(() => (
      <motion.circle
        cx={cx}
        initial={{ strokeWidth: 10 }}
        style={{ background: '#fff', pathLength, x: 100 }}
      />
    ))
    expect(html).toMatch(/style="[^"]*background:#fff/)
  })

  // framer marks reorder items draggable="false" on SSR so the native HTML5
  // drag image doesn't fight the pointer-driven reorder. (Fixed in item.tsx.)
  it('Reorder.Item emits draggable="false" on SSR', () => {
    const html = renderToString(() => (
      <Reorder.Group onReorder={() => {}} values={[0]}>
        <Reorder.Item value="a" />
      </Reorder.Group>
    ))
    expect(html).toContain('draggable="false"')
  })
})

describe('SSR parity (framer-motion) — long tail', () => {
  // framer: motion.create(Fragment) with the full grab-bag of motion props
  // renders without throwing. Solid has no Fragment *component*, so the
  // faithful analogue is motion.create over a component that renders only
  // its children (no DOM element of its own, no ref target).
  it("doesn't throw when rendering a Fragment-like child component", () => {
    const FragmentLike = (props: { children?: JSX.Element }) => <>{props.children}</>
    const MotionFragment = motion.create(FragmentLike)
    const html = renderToString(() => (
      <MotionFragment
        initial={{ x: 100 }}
        whileTap={{ opacity: 0 }}
        drag
        layout
        layoutId="a"
        style={{ opacity: 1 }}
      />
    ))
    expect(typeof html).toBe('string')
  })

  // framer: '<div tabindex="0"></div>' — onTapStart alone must make the
  // element keyboard-focusable (render.test.tsx covers whileTap/onTap).
  it('sets tabindex="0" when onTapStart is set', () => {
    const html = renderToString(() => <motion.div onTapStart={() => {}} />)
    expect(html).toMatch(/tabindex="0"/i)
  })
})

describe('SSR parity (framer-motion) — Reorder', () => {
  // framer: '<ul style="overflow-anchor:none"><li draggable="false"
  // style="z-index:unset;transform:none;-webkit-touch-callout:none;
  // -webkit-user-select:none;user-select:none;touch-action:pan-x"></li></ul>'
  it('renders ul/li with touch-scroll-disabling styles', () => {
    const html = renderToString(() => (
      <Reorder.Group onReorder={() => {}} values={[0]}>
        <Reorder.Item value="a" />
      </Reorder.Group>
    ))
    expect(html).toMatch(/<ul[^>]*style="[^"]*overflow-anchor:none/)
    expect(html).toMatch(/<li[^>]*draggable="false"/)
    expect(html).toMatch(/<li[^>]*style="[^"]*z-index:unset/)
    expect(html).toMatch(/<li[^>]*style="[^"]*touch-action:pan-x/)
    expect(html).toMatch(/<li[^>]*style="[^"]*user-select:none/)
    expect(html).toMatch(/<li[^>]*style="[^"]*-webkit-touch-callout:none/)
  })

  // framer: '<ul style="overflow-anchor:none"><li style="z-index:unset;
  // transform:none"></li></ul>' — no touch/drag scaffolding when the item
  // opts out of the built-in drag listener.
  it("doesn't render touch-scroll-disabling styles when dragListener={false}", () => {
    const html = renderToString(() => (
      <Reorder.Group onReorder={() => {}} values={[0]}>
        <Reorder.Item value="a" dragListener={false} />
      </Reorder.Group>
    ))
    expect(html).toMatch(/<li[^>]*style="[^"]*z-index:unset/)
    expect(html).not.toContain('touch-action')
    expect(html).not.toContain('user-select')
    expect(html).not.toContain('draggable')
  })

  // framer: same markup with <div>s when `as` overrides the default ul/li.
  it('honors the `as` prop on Group and Item', () => {
    const html = renderToString(() => (
      <Reorder.Group as="div" onReorder={() => {}} values={[0]}>
        <Reorder.Item as="div" value="a" />
      </Reorder.Group>
    ))
    expect(html).not.toContain('<ul')
    expect(html).not.toContain('<li')
    expect(html).toMatch(/<div[^>]*style="[^"]*overflow-anchor:none/)
    expect(html).toMatch(/<div[^>]*draggable="false"[^>]*style="[^"]*touch-action:pan-x/)
  })
})
