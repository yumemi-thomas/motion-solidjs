import { createEffect, getOwner, onCleanup, untrack } from 'solid-js'
import { type MotionValue, cancelFrame, collectMotionValues, frame, motionValue } from 'motion-dom'

type CombinedMotionValue<T> = ReturnType<typeof createCombinedMotionValue<T>>

function replaceSubscriptions(
  subscriptions: VoidFunction[],
  values: readonly MotionValue[],
  listener: VoidFunction,
) {
  for (const unsubscribe of subscriptions.splice(0)) unsubscribe()
  subscriptions.push(...values.map((value) => value.on('change', listener)))
}

/**
 * Low-level primitive: returns a `MotionValue<T>` whose value is recomputed
 * from `combineValues()` whenever a subscribed source emits. Callers wire
 * sources up explicitly via the returned `subscribe(values)`. Most consumers
 * want `createTransform` / `createComputed` / `createMotionTemplate` instead.
 */
export function createCombinedMotionValue<T>(combineValues: () => T) {
  const value = motionValue(combineValues())

  /**
   * Create a function that will update the template motion value with the latest values.
   * This is pre-bound so whenever a motion value updates it can schedule its
   * execution in Framesync. If it's already been scheduled it won't be fired twice
   * in a single frame.
   */
  const updateValue = () => value.set(combineValues())

  const scheduleUpdate = () => frame.preRender(updateValue, false, true)
  const subscriptions: VoidFunction[] = []

  const subscribe = (values: readonly MotionValue[]) => {
    replaceSubscriptions(subscriptions, values, scheduleUpdate)
  }
  const unsubscribe = () => {
    replaceSubscriptions(subscriptions, [], scheduleUpdate)
    cancelFrame(updateValue)
  }

  if (getOwner()) {
    onCleanup(() => {
      unsubscribe()
    })
  }
  return {
    subscribe,
    unsubscribe,
    value,
    updateValue,
  }
}

/**
 * Internal deep interface for a fixed set of source MotionValues. Callers only
 * provide the computation and sources; subscription, frame coalescing and
 * owner cleanup remain inside this module.
 */
export function createDerivedMotionValue<T>(
  combineValues: () => T,
  sources: readonly MotionValue[],
): MotionValue<T> {
  const combined = createCombinedMotionValue(combineValues)
  combined.subscribe(sources)
  return combined.value
}

function collectDerivedValue<T>(
  combined: CombinedMotionValue<T>,
  computed: () => T,
): readonly MotionValue[] {
  collectMotionValues.current = []
  combined.updateValue()
  const collected = collectMotionValues.current
  collectMotionValues.current = undefined
  return collected
}

/**
 * Internal deep interface for computations whose MotionValue dependencies can
 * change. Re-collection and re-subscription are one lifecycle operation.
 */
export function createDependencyTrackedMotionValue<T>(computed: () => T): MotionValue<T> {
  collectMotionValues.current = []
  const combined = createCombinedMotionValue(computed)
  combined.subscribe(collectMotionValues.current)
  collectMotionValues.current = undefined

  createEffect(
    () => collectDerivedValue(combined, computed),
    (sources) => {
      combined.subscribe(sources)
      // Catch changes between the compute and apply phases without making
      // this effect callback a second dependency-collection scope.
      untrack(combined.updateValue)
    },
  )

  return combined.value
}
