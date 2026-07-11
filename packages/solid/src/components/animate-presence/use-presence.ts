import { createSignal, onCleanup, type Accessor } from 'solid-js'
import { injectAnimatePresence } from './presence'

export type UsePresenceResult = [Accessor<boolean>, VoidFunction]

/**
 * Accessor that reads `true` while the component is present and `false` once
 * `<AnimatePresence>` has begun exiting it. Returns `true` when called
 * outside an `<AnimatePresence>` boundary.
 *
 * How the flip works in this port: when a child is removed, Solid disposes
 * that child generation's reactive owner at the exact moment its exit begins
 * (transition-group keeps only the DOM alive for the exit animation). This
 * hook flips its signal in that disposal via `onCleanup` — per child, so
 * still-present siblings keep reading `true`.
 *
 * Reactivity caveat: bindings *inside* the exiting subtree can no longer
 * re-render (their owner is disposed), so during an exit the accessor is for
 * imperative reads — event handlers on the exiting DOM, or accessors captured
 * outside the boundary. This differs from motion/react, where the exiting
 * child stays fully live and re-renders with `isPresent === false`.
 *
 * @example
 * ```tsx
 * function Item() {
 *   const isPresent = useIsPresent()
 *   return <div onClick={() => !isPresent() && cancelPendingWork()}>…</div>
 * }
 * ```
 */
export function useIsPresent(): Accessor<boolean> {
  const presence = injectAnimatePresence(null)
  if (!presence) return () => true
  // ownedWrite: internal flag written from this owner's own disposal.
  const [present, setPresent] = createSignal(true, { ownedWrite: true })
  onCleanup(() => setPresent(false))
  return present
}

/**
 * Read the `custom` prop forwarded by the nearest `<AnimatePresence>`.
 * Useful for variant resolvers that need per-exit data.
 *
 * @example
 * ```tsx
 * <AnimatePresence custom={direction()}>
 *   <Slide />
 * </AnimatePresence>
 *
 * function Slide() {
 *   const dir = usePresenceData<number>()
 *   return <motion.div exit={{ x: dir() === 1 ? 100 : -100 }} />
 * }
 * ```
 */
export function usePresenceData<T = unknown>(): Accessor<T | undefined> {
  const presence = injectAnimatePresence(null)
  return () => presence?.custom as T | undefined
}

/**
 * Returns `[isPresent, safeToRemove]`. The second tuple slot is a no-op in
 * the Solid port — exit timing is owned by transition-group — but the shape
 * mirrors framer-motion for parity.
 *
 * @example
 * ```tsx
 * const [isPresent] = usePresence()
 * createEffect(() => console.log('present:', isPresent()))
 * ```
 */
export function usePresence(): UsePresenceResult {
  return [useIsPresent(), () => {}]
}
