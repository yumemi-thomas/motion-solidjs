import {
  buildHTMLStyles,
  buildSVGAttrs,
  camelCaseAttributes,
  camelToDash,
  isForcedMotionValue,
  isMotionValue,
  isSVGTag,
} from 'motion-dom'
import type { HTMLRenderState, ResolvedValues, SVGRenderState } from 'motion-dom'

import type { PresenceContext } from '@/components/animate-presence/presence'
import type { MotionProps } from '@/components/motion'
import type {
  MotionStateContext,
  MotionStyleProps,
  MotionStyleValue,
  Options,
  VariantType,
} from '@/types'
import type { MotionHandle } from './create-motion'
import type { ResolvedOptions } from './motion-dom-props'
import { resolveDefinitionTarget } from './resolve-variant'

/** Internal style representation after adapting Solid props for motion-dom. */
export type MotionStyleRecord = Record<string, MotionStyleValue>

export type MotionOptionsWithPresence = ResolvedOptions & {
  presenceContext?: PresenceContext
}

function isCustomProperty(key: string): boolean {
  return key.startsWith('--')
}

/** Adapt a public Solid/kebab-case key to motion-dom's camelCase representation. */
function toMotionStyleKey(key: string): string {
  return isCustomProperty(key)
    ? key
    : key.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
}

/** Adapt a motion-dom camelCase key to the key Solid's style spread writes. */
function toSolidStyleKey(key: string): string {
  return isCustomProperty(key) ? key : camelToDash(key)
}

function valueIsDefined(value: unknown) {
  return value !== undefined && value !== null
}

function targetDefinesKey(
  target: Options['initial'],
  key: string,
  variants: Options['variants'],
  custom: unknown,
): boolean {
  if (!valueIsDefined(target) || typeof target === 'boolean') return false
  const resolved = resolveDefinitionTarget(target, variants, custom)
  return Boolean(resolved && valueIsDefined(resolved[key]))
}

function getTagName(tag: MotionProps<any>['as']) {
  return typeof tag === 'string' ? tag : 'div'
}

function isForcedStyleMotionValue(
  key: string,
  options: Pick<MotionHandle['options'], 'layout' | 'layoutId'>,
) {
  return isForcedMotionValue(toMotionStyleKey(key), options)
}

function isResolvedValue(value: MotionStyleValue): value is string | number {
  return typeof value === 'string' || typeof value === 'number'
}

function readMotionValue(value: MotionStyleValue): MotionStyleValue {
  return isMotionValue(value) ? value.get() : value
}

function toResolvedValues(values: MotionStyleRecord): ResolvedValues {
  const resolved: ResolvedValues = {}
  for (const key in values) {
    const value = readMotionValue(values[key])
    if (isResolvedValue(value)) resolved[key] = value
  }
  return resolved
}

function createHTMLRenderState(): HTMLRenderState {
  return { transform: {}, transformOrigin: {}, style: {}, vars: {} }
}

function createSVGRenderState(): SVGRenderState {
  return { ...createHTMLRenderState(), attrs: {} }
}

function buildSolidHTMLStyle(
  latestValues: MotionStyleRecord,
  transformTemplate?: MotionProps['transformTemplate'],
): MotionStyleRecord | null {
  const state = createHTMLRenderState()
  buildHTMLStyles(state, toResolvedValues(latestValues), transformTemplate)
  const result: MotionStyleRecord = { ...state.style }
  for (const key in state.vars) result[key] = state.vars[key]
  return Object.keys(result).length === 0 ? null : result
}

function buildSolidSVGAttrs(
  latestValues: MotionStyleRecord,
  tag: string,
  styleProp?: MotionStyleProps,
  transformTemplate?: MotionProps['transformTemplate'],
): { attrs: MotionStyleRecord; style: MotionStyleRecord } {
  const state = createSVGRenderState()
  buildSVGAttrs(state, toResolvedValues(latestValues), isSVGTag(tag), transformTemplate, styleProp)
  const attrs: MotionStyleRecord = {}
  for (const key in state.attrs) {
    const attrKey = camelCaseAttributes.has(key) ? key : toSolidStyleKey(key)
    attrs[attrKey] = state.attrs[key]
  }
  return { attrs, style: { ...state.style, ...state.vars } }
}

function resolveInitialVariant(
  definition?: Options['animate'],
  variants?: Options['variants'],
  custom?: Options['custom'],
  takeLast = false,
): VariantType | undefined {
  const merged = resolveDefinitionTarget(definition, variants, custom)
  if (!merged) return undefined
  for (const key in merged) {
    const value = merged[key]
    if (Array.isArray(value)) merged[key] = value[takeLast ? value.length - 1 : 0]
  }
  return merged
}

function resolveDefinitionCustom(options: MotionOptionsWithPresence): unknown {
  return options.custom ?? options.presenceContext?.custom
}

function resolveDefinitionValues(
  options: MotionOptionsWithPresence,
  context?: MotionStateContext,
): ResolvedValues {
  let initial =
    options.initial === undefined && options.variants ? context?.initial : options.initial
  if (options.presenceContext?.initial === false) initial = false
  const isInitialAnimationBlocked = initial === false
  const sources: Array<'initial' | 'animate'> = isInitialAnimationBlocked
    ? ['initial', 'animate']
    : ['initial']
  const custom = resolveDefinitionCustom(options)
  const resolved: ResolvedValues = {}
  for (const variant of sources) {
    const definition = options[variant] || context?.[variant]
    if (typeof definition === 'boolean') continue
    Object.assign(
      resolved,
      resolveInitialVariant(definition, options.variants, custom, isInitialAnimationBlocked),
    )
  }
  return resolved
}

function styleMotionValueSnapshot(options: MotionOptionsWithPresence): ResolvedValues {
  const styleSnapshot: ResolvedValues = {}
  if (!options.style) return styleSnapshot
  for (const key in options.style) {
    const motionKey = toMotionStyleKey(key)
    const value = options.style[key]
    if (isMotionValue(value)) {
      styleSnapshot[motionKey] = value.get()
    } else if (isForcedStyleMotionValue(motionKey, options) && isResolvedValue(value)) {
      styleSnapshot[motionKey] = value
    }
  }
  return styleSnapshot
}

export function resolveInitialValues(
  options: MotionOptionsWithPresence,
  context?: MotionStateContext,
): ResolvedValues {
  return {
    ...styleMotionValueSnapshot(options),
    ...resolveDefinitionValues(options, context),
  }
}

export function resolveLateStyleMotionValues(
  options: MotionOptionsWithPresence,
  context?: MotionStateContext,
): ResolvedValues {
  const snapshot = styleMotionValueSnapshot(options)
  const owned = resolveDefinitionValues(options, context)
  for (const key in owned) delete snapshot[key]
  return snapshot
}

/**
 * Mirror of framer-motion's `copyRawValuesOnly`: copy plain CSS values into
 * `base`, leaving MotionValues and forced motion values to render from
 * `latestValues` (which the caller spreads OVER `base`, so any key motion
 * owns — initial/animate-resolved, MV snapshots, animated values — wins by
 * ordering, exactly like react's `{...rawStatics, ...builtFromLatestValues}`).
 *
 * Side effects per style entry: MVs register with the VisualElement (its
 * `addValue` seeds `latestValues` from the MV and binds it to the render
 * loop), and MV/forced values ensure the VE exists so baseTarget tracking
 * covers removed-key fallbacks such as whileFocus -> blur.
 */
function applyHTMLStyleValues(
  base: MotionStyleRecord,
  styleProp: MotionStyleRecord,
  motionProps: MotionHandle['options'],
  state: MotionHandle,
) {
  for (const key in styleProp) {
    const value = styleProp[key]
    const motionKey = toMotionStyleKey(key)
    if (isMotionValue(value)) {
      // The VE self-registers style MotionValues: its constructor and every
      // `update()` scrape them from props (`scrapeMotionValuesFromProps`).
      // Without a feature bundle there is no renderer, the VE stays
      // unconstructed and the MV renders its current value statically —
      // motion/react parity; the tracked machinery read in `getAttrs`
      // re-runs this computation on install.
      state.ensureVisualElement()
    } else if (isForcedStyleMotionValue(motionKey, motionProps)) {
      // Forced statics render from latestValues (the creation snapshot
      // scrapes them, mirroring react's makeLatestValues; the VE's update
      // scrape tracks later changes) — they just need the VE to exist for
      // baseTarget tracking.
      state.ensureVisualElement()
    } else {
      base[key] = value
    }
  }
}

function resolveStyleMotionValues(values: MotionStyleRecord): MotionStyleRecord {
  const resolved: MotionStyleRecord = {}
  for (const key in values) {
    resolved[key] = readMotionValue(values[key])
  }
  return resolved
}

function addDragStyles(styleProps: MotionStyleRecord, props: MotionProps) {
  if (props.drag && props.dragListener !== false) {
    Object.assign(styleProps, {
      userSelect: 'none',
      WebkitUserSelect: 'none',
      WebkitTouchCallout: 'none',
      touchAction: props.drag === true ? 'none' : `pan-${props.drag === 'x' ? 'y' : 'x'}`,
    })
  }
}

function buildFinalStyle(
  styleProps: MotionStyleRecord,
  transformTemplate: MotionProps['transformTemplate'],
  isSVG: boolean,
) {
  if (isSVG) {
    const kebab: MotionStyleRecord = {}
    for (const key in styleProps) {
      kebab[toSolidStyleKey(key)] = styleProps[key]
    }
    return kebab
  }

  const built = buildSolidHTMLStyle(styleProps, transformTemplate)
  if (!built) return {}
  // motion-dom's buildHTMLStyles emits camelCase keys (React accepts those on a
  // style object). Solid's runtime applies a spread `style` object via
  // `style.setProperty(key, value)`, which is a no-op for camelCase names — so
  // multi-word props (backgroundColor, borderRadius, …) would silently vanish.
  // Convert to kebab-case (leaving custom properties and already-kebab keys
  // untouched) so the static-style path matches the animated-style path.
  const kebab: MotionStyleRecord = {}
  for (const key in built) {
    kebab[toSolidStyleKey(key)] = built[key]
  }
  return kebab
}

export function buildMotionAttrs(options: {
  motionProps: MotionHandle['options']
  // `transform` is a top-level SVG attribute, not on the base MotionProps surface.
  props: MotionProps & { transform?: MotionStyleValue }
  state: MotionHandle
}) {
  const isSVG = options.state.type === 'svg'
  const attrsProps: Record<string, unknown> = {}
  const currentValues = options.motionProps.motionConfig?.isStatic
    ? resolveInitialValues(options.motionProps, options.state.context)
    : options.state.visualElement?.latestValues || options.state.latestValues
  // The public style prop is strictly typed (kebab-case csstype); internally
  // the pipeline mixes kebab and camelCase keys, so widen to a string record.
  const styleProp: MotionStyleRecord = options.props.style ?? {}
  let styleProps: MotionStyleRecord

  if (isSVG) {
    // SVG styleProps start from the raw style prop, which can hold
    // MotionValues — resolve them to current values before building.
    styleProps = resolveStyleMotionValues(styleProp)
  } else {
    const base: MotionStyleRecord = {}
    applyHTMLStyleValues(base, styleProp, options.motionProps, options.state)
    styleProps = { ...base, ...currentValues }
  }

  if (isSVG) {
    // Keep raw user CSS (non-MotionValue, non-transform) in `style` rather than
    // letting motion-dom's buildSVGAttrs turn every non-transform value into an
    // SVG attribute (it does `state.attrs = state.style` for non-root SVG tags).
    // Mirrors framer-motion's copyRawValuesOnly: transform shortcuts (x/y/scale)
    // and MotionValues still route through buildSVGAttrs to become transform/attrs.
    const rawCss: MotionStyleRecord = {}
    const svgInput: MotionStyleRecord = { ...currentValues }
    for (const key in styleProps) {
      const isRawCss =
        !isMotionValue(styleProp[key]) && !isForcedStyleMotionValue(key, options.motionProps)
      if (isRawCss) rawCss[key] = styleProps[key]
      else svgInput[key] = styleProps[key]
    }
    // Scrape a `transform` prop (MotionValue or string) into the SVG values so
    // motion-dom's buildSVGAttrs routes it to `style.transform` (+ transform-
    // origin / transform-box) rather than leaving it as a raw `transform`
    // attribute. Mirrors motion/react's scrapeMotionValuesFromProps → buildSVGAttrs.
    const transformProp = options.props.transform
    if (transformProp !== undefined && svgInput.transform === undefined) {
      svgInput.transform = isMotionValue(transformProp) ? transformProp.get() : transformProp
      // The SVG VE self-registers MotionValue props (incl. `transform`) via
      // its scrapeMotionValuesFromProps; it just needs to exist.
      if (isMotionValue(transformProp)) options.state.ensureVisualElement()
    }
    const { attrs: svgAttrs, style: svgStyle } = buildSolidSVGAttrs(
      svgInput,
      getTagName(options.state.options.as),
      options.props.style,
      options.motionProps.transformTemplate,
    )
    Object.assign(attrsProps, svgAttrs)
    styleProps = { ...rawCss, ...svgStyle }
  }

  addDragStyles(styleProps, options.props)
  attrsProps.style = buildFinalStyle(styleProps, options.motionProps.transformTemplate, isSVG)
  return attrsProps
}

export function cleanStylePropForMotionDom(
  style: MotionStyleProps | undefined,
  options: MotionProps,
  // Presence-aware custom; defaults to the component's own prop.
  custom: unknown = options.custom,
): MotionStyleRecord | undefined {
  if (!style || typeof style !== 'object') return undefined

  const styleRecord: MotionStyleRecord = style
  let cleanStyle: MotionStyleRecord | undefined
  for (const key in styleRecord) {
    const motionKey = toMotionStyleKey(key)
    const forcedByLayout =
      (options.layout || options.layoutId !== undefined) &&
      isForcedStyleMotionValue(motionKey, options)
    if (
      !isMotionValue(styleRecord[key]) &&
      // Layout-forced values (scale-corrected keys and opacity under
      // layout/layoutId) stay in motion-dom's style — react passes them
      // through raw, and the latest-values scrape needs them as the
      // pre-animation paint/origin. Plain transforms stay filtered when
      // owned by initial/animate so a style update can't fight the
      // animation (transforms are "forced" unconditionally upstream).
      !forcedByLayout &&
      (targetDefinesKey(options.initial, motionKey, options.variants, custom) ||
        targetDefinesKey(options.animate, motionKey, options.variants, custom))
    ) {
      continue
    }
    cleanStyle ??= {}
    cleanStyle[motionKey] = styleRecord[key]
  }
  return cleanStyle
}
