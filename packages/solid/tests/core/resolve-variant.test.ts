import { describe, expect, it } from 'vitest'
import { resolveDefinitionTarget } from '@/core/resolve-variant'

// Pins raw definition resolution. Style ownership is tested through the
// motion attribute rendering module's interface in motion-attrs-style.test.ts.

describe('resolveDefinitionTarget', () => {
  it('merges transitionEnd keys over the target and strips the config props', () => {
    expect(
      resolveDefinitionTarget({ x: 1, transition: { duration: 1 }, transitionEnd: { y: 2 } }, {}),
    ).toEqual({ x: 1, y: 2 })
  })

  it('resolves variant labels', () => {
    expect(resolveDefinitionTarget('active', { active: { opacity: 1 } })).toEqual({ opacity: 1 })
  })

  it('resolves function variants with custom', () => {
    const variants = { active: (custom: number) => ({ x: custom * 2 }) }
    expect(resolveDefinitionTarget('active', variants, 21)).toEqual({ x: 42 })
  })
})
