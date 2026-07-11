// Ported from motion/react: packages/framer-motion/src/motion/__tests__/unit-type-shadow.test.tsx
// React's `rerender(<Component />)` (which upstream needs to kick the animation)
// is dropped — Solid motion components start their mount animation on mount.
// jest-dom's `toHaveStyle` → the local `expectStyle` helper shared with
// animate-prop-parity.test.tsx (inline style read, whitespace/colour normalised
// through jsdom's cssstyle so both sides serialize identically).
import { cleanup, render } from '@solidjs/testing-library'
import { afterEach, describe, expect, it } from 'vitest'
import { motion } from '@/components'

afterEach(() => cleanup())

const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase()
function cssNormalize(prop: string, value: string): string {
  const d = document.createElement('div')
  d.style.setProperty(prop, value)
  const out = d.style.getPropertyValue(prop)
  return out === '' ? value : out
}
function expectStyle(el: Element, decl: string) {
  const idx = decl.indexOf(':')
  const prop = decl.slice(0, idx).trim()
  const expected = decl.slice(idx + 1).trim()
  const actual = (el as HTMLElement).style.getPropertyValue(prop)
  expect(norm(cssNormalize(prop, actual))).toBe(norm(cssNormalize(prop, expected)))
}

describe('box-shadow support', () => {
  it('box-shadow should animate correctly, even with no initial set', async () => {
    const element = await new Promise<Element>((resolve) => {
      const wrapper = render(() => (
        <motion.div
          animate={{ boxShadow: '5px 5px 50px #000' }}
          transition={{ duration: 0.05 }}
          onAnimationComplete={() =>
            requestAnimationFrame(() => resolve(wrapper.container.firstChild as Element))
          }
          // It'd be preferable for `boxShadow` to be read implicitly as "none";
          // jsdom doesn't have this default (upstream carries the same note).
          style={{ 'box-shadow': 'none' }}
        />
      ))
    })

    expectStyle(element, 'box-shadow: 5px 5px 50px #000')
  })

  it('box-shadow should animate correctly, even when read from browser in weird format', async () => {
    const element = await new Promise<Element>((resolve) => {
      const wrapper = render(() => (
        <motion.div
          animate={{ boxShadow: '5px 5px 0px #fff' }}
          transition={{ duration: 0.05 }}
          onAnimationComplete={() =>
            requestAnimationFrame(() => resolve(wrapper.container.firstChild as Element))
          }
          style={{ 'box-shadow': 'rgb(0, 0, 0) 5px 5px 50px 0px' }}
        />
      ))
    })

    expectStyle(element, 'box-shadow: 5px 5px 0px #fff')
  })
})
