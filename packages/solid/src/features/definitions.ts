import { getFeatureDefinitions, setFeatureDefinitions } from 'motion-dom'

import type { MotionHandle } from '@/core/create-motion'
import { setProjectionInit } from '@/core/projection-init'

/**
 * The registry shape `setFeatureDefinitions` accepts. motion-dom declares
 * the type but doesn't export it, so derive it from the setter's signature.
 */
export type FeatureDefinitions = Parameters<typeof setFeatureDefinitions>[0]

/**
 * One registry entry. motion-dom doesn't export the interface, so derive it
 * from the record type.
 */
export type FeatureDefinition = NonNullable<FeatureDefinitions[keyof FeatureDefinitions]>

/**
 * Upstream's featureProps key order (motion/features/definitions.ts).
 * VisualElement.updateFeatures mounts features by iterating the registry in
 * insertion order, and mount order decides gesture listener registration
 * order. `drag` MUST mount before `tap`: both add a window `pointerup`
 * listener during pointerdown, and at pointerup the drag's listener has to
 * run first so it releases the global drag lock before motion-dom's press
 * checks `isDragActive()` — otherwise the press-end callback is swallowed
 * and `whileTap` never deactivates after a drag.
 */
const featureMountOrder = [
  'animation',
  'exit',
  'drag',
  'focus',
  'hover',
  'tap',
  'pan',
  'inView',
  'layout',
] as const satisfies ReadonlyArray<keyof FeatureDefinitions>

// Compile-time exhaustiveness: adding a key to motion-dom's registry type
// without slotting it into featureMountOrder is an error.
type UnorderedFeature = Exclude<keyof FeatureDefinitions, (typeof featureMountOrder)[number]>
const _assertAllFeaturesOrdered: UnorderedFeature[] = []
void _assertAllFeaturesOrdered

/**
 * Merge a bundle's feature definitions into motion-dom's global registry
 * (the upstream model: LazyMotion and eager namespaces both load features
 * globally; VisualElement.updateFeatures instantiates them per node when
 * `isEnabled(props)` matches). The merged registry is rebuilt in upstream's
 * canonical key order so mount order matches motion/react no matter which
 * bundle (domAnimation, domMax, LazyMotion) loads first. A bundle carrying
 * layout/drag also installs the per-VE projection initializer.
 */
export function installFeatureDefinitions(
  definitions: FeatureDefinitions,
  projection?: (handle: MotionHandle) => void,
): void {
  const merged = { ...getFeatureDefinitions(), ...definitions }
  const ordered: FeatureDefinitions = {}
  for (const key of featureMountOrder) {
    const definition = merged[key]
    if (definition) ordered[key] = definition
  }
  setFeatureDefinitions(ordered)
  if (projection) setProjectionInit(projection)
}
