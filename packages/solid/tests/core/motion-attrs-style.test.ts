import { describe, expect, it } from 'vitest'
import { cleanStylePropForMotionDom, resolveInitialValues } from '@/core/motion-attrs-style'
import type { MotionProps } from '@/components/motion'

describe('motion attribute rendering', () => {
  it('normalizes Solid style keys once while preserving custom properties', () => {
    const options: MotionProps = {}
    expect(
      cleanStylePropForMotionDom({ 'background-color': '#fff', '--accent-color': '#f00' }, options),
    ).toEqual({ backgroundColor: '#fff', '--accent-color': '#f00' })
  })

  it('keeps CSS transition style when animate only defines transition config', () => {
    const options: MotionProps = { animate: { x: 1, transition: { duration: 1 } } }
    expect(cleanStylePropForMotionDom({ transition: 'opacity 0.2s' }, options)).toEqual({
      transition: 'opacity 0.2s',
    })
  })

  it('filters keys owned by transitionEnd and variant labels', () => {
    const options: MotionProps = {
      initial: 'shown',
      animate: { transitionEnd: { display: 'block' } },
      variants: { shown: { opacity: 1 } },
    }
    expect(
      cleanStylePropForMotionDom({ display: 'none', opacity: 0, width: '10px' }, options),
    ).toEqual({ width: '10px' })
  })

  it('uses custom when resolving function-variant ownership', () => {
    const options: MotionProps = {
      initial: 'position',
      custom: { key: 'y' },
      variants: { position: (custom: { key: string }) => ({ [custom.key]: 1 }) },
    }
    expect(cleanStylePropForMotionDom({ x: 1, y: 2 }, options)).toEqual({ x: 1 })
  })

  it('normalizes forced style snapshots into motion-dom keys', () => {
    expect(
      resolveInitialValues({
        layout: true,
        style: { 'border-radius': '8px', '--radius': '4px' },
      }),
    ).toEqual({ borderRadius: '8px' })
  })
})
