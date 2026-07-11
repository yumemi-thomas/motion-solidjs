// Ported from motion/react:
// packages/framer-motion/src/value/use-will-change/__tests__/will-change.ssr.test.tsx
//
// Upstream runs the 8 cases twice (renderToString + renderToStaticMarkup);
// Solid has a single renderToString so each case runs once. Upstream asserts
// exact output strings — Solid's server renderer formats/orders the style
// attribute differently, so we assert the load-bearing fragments instead
// (will-change presence/absence plus the values that must render).
// React's camelCase `style={{ willChange }}` → the port's kebab-case
// `style={{ 'will-change': ... }}`.
import { renderToString } from '@solidjs/web'
import { motionValue } from 'motion-dom'
import { describe, expect, it } from 'vitest'
import { MotionConfig, motion } from '@/components'

describe('SSR — will-change', () => {
  it('will-change not applied', () => {
    const html = renderToString(() => (
      <motion.div
        initial={{
          x: 100,
          clipPath: 'inset(10px)',
          '--color': '#000',
        }}
        animate={{
          x: 200,
          clipPath: 'inset(20px)',
          '--color': '#fff',
        }}
      />
    ))

    expect(html).toContain('--color:#000')
    expect(html).toContain('clip-path:inset(10px)')
    expect(html).toContain('translateX(100px)')
    expect(html).not.toContain('will-change')
  })

  it('will-change not set in static mode', () => {
    const html = renderToString(() => (
      <MotionConfig isStatic>
        <motion.div
          initial={{ x: 100, clipPath: 'inset(10px)' }}
          animate={{ x: 200, clipPath: 'inset(20px)' }}
        />
      </MotionConfig>
    ))

    expect(html).toContain('clip-path:inset(10px)')
    expect(html).toContain('translateX(100px)')
    expect(html).not.toContain('will-change')
  })

  it('will-change manually set', () => {
    const html = renderToString(() => (
      <motion.div
        initial={{ x: 100, '--color': '#000' }}
        animate={{ x: 200 }}
        style={{ 'will-change': 'opacity' }}
      />
    ))

    expect(html).toContain('will-change:opacity')
    expect(html).toContain('--color:#000')
    expect(html).toContain('translateX(100px)')
  })

  it('will-change manually set without animated values', () => {
    const html = renderToString(() => <motion.div style={{ 'will-change': 'opacity' }} />)

    expect(html).toContain('will-change:opacity')
  })

  it('will-change not set without animated values', () => {
    const html = renderToString(() => <motion.div style={{}} />)

    expect(html).not.toContain('will-change')
  })

  it('externally defined MotionValues not automatically added to will-change', () => {
    const opacity = motionValue(0.5)
    const html = renderToString(() => <motion.div style={{ opacity }} />)

    expect(html).toContain('opacity:0.5')
    expect(html).not.toContain('will-change')
  })

  it('will-change manually set by MotionValue', () => {
    const willChange = motionValue('opacity')
    const html = renderToString(() => (
      <motion.div
        initial={{ x: 100, '--color': '#000' }}
        animate={{ x: 200 }}
        style={{ 'will-change': willChange }}
      />
    ))

    expect(html).toContain('will-change:opacity')
    expect(html).toContain('--color:#000')
    expect(html).toContain('translateX(100px)')
  })

  it('will-change correctly not applied when isStatic', () => {
    const html = renderToString(() => (
      <MotionConfig isStatic>
        <motion.div initial={{ x: 100, '--color': '#000' }} animate={{ x: 200 }} />
      </MotionConfig>
    ))

    expect(html).toContain('--color:#000')
    expect(html).toContain('translateX(100px)')
    expect(html).not.toContain('will-change')
  })
})
