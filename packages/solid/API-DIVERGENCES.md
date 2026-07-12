# API divergences from motion/react

`motion-solidjs` tracks the public API of [motion/react](https://motion.dev) but is written
Solid-first: where React parity conflicts with Solid conventions, Solid wins. This page lists
every known divergence, whether it is intentional, and what to use instead.

## Summary

| motion/react API                                                   | motion-solidjs                                                                  | Status                        | Notes                                                                                                                                                                                                             |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useMotionValue`, `useTransform`, `useSpring`, `useScroll`, …      | `createMotionValue`, `createTransform`, `createSpring`, `createScroll`, …       | intentional                   | Solid `create*` naming only; no `use*` aliases are exported.                                                                                                                                                      |
| `style` prop (camelCase, loose)                                    | `style` prop (kebab-case, strict Solid `JSX.CSSProperties` + motion shorthands) | intentional                   | Solid-faithful styling; unknown/camelCase CSS keys are rejected at the type level.                                                                                                                                |
| SVG detection by tag/capital-letter heuristic (`is-svg-component`) | Known SVG tag list + explicit `motion.create(Comp, { type: 'svg' })`            | intentional                   | React's "capital letter means SVG component" heuristic doesn't apply to Solid; custom SVG components opt in explicitly.                                                                                           |
| `useDomEvent(ref, event, handler)`                                 | not ported                                                                      | intentional                   | Use Solid's native `on:*` handlers, or `addDomEvent` (re-exported from `motion-dom`) with `onCleanup`.                                                                                                            |
| `isMotionComponent` / `unwrapMotionComponent`                      | not ported                                                                      | intentional                   | `motion.create` returns a plain Solid component; there is no wrapper to detect or unwrap.                                                                                                                         |
| `values` prop on motion components                                 | not ported                                                                      | intentional                   | Framer-canvas internal API; not part of the supported userland surface.                                                                                                                                           |
| `MotionConfig isValidProp` / `@emotion/is-prop-valid` integration  | not ported                                                                      | intentional                   | Exists upstream to fix React styled-components/emotion prop forwarding; not a problem Solid has. Motion props are stripped via an explicit list.                                                                  |
| `useAnimation` / `useAnimationControls`                            | not ported                                                                      | intentional (legacy upstream) | Upstream types call these `LegacyAnimationControls`. Use `createAnimate()` (the `useAnimate` equivalent) or drive shared `MotionValue`s / variants instead.                                                       |
| `useMotionValueEvent`                                              | `createMotionValueEvent`                                                        | intentional (rename)          | Behavior-tested; upstream's type-level inference test has no counterpart yet.                                                                                                                                     |
| `usePresence` `safeToRemove`                                       | no-op                                                                           | intentional (architecture)    | Exit timing is owned by the transition-group integration; `isPresent` flips per child, but unmount deferral via `safeToRemove` doesn't apply.                                                                     |
| `useIsPresent` reactivity during exit                              | imperative reads only                                                           | intentional (architecture)    | Solid disposes the exiting subtree's reactive owner when the exit begins, so bindings inside it can't re-render; the accessor returns correct values when read imperatively (event handlers, captured accessors). |
| `<MotionConfig skipAnimations>`                                    | `<MotionConfig skipAnimations>`                                                 | supported                     | Tree-scoped instant completion for E2E/visual testing. The global escape hatch also exists: `MotionGlobalConfig.skipAnimations`.                                                                                  |
| `<AnimatePresence anchorY>`                                        | `<AnimatePresence anchorY>`                                                     | supported                     | `popLayout` pops anchor to `top` (default) or `bottom`, alongside `anchorX`.                                                                                                                                      |
| `useSpring(..., { skipInitialAnimation })`                         | `createSpring(..., { skipInitialAnimation })`                                   | supported                     | Jump on the first source change instead of animating (scroll-restoration case).                                                                                                                                   |
| `<AnimatePresence propagate>`                                      | not yet ported                                                                  | under consideration           | Nested-presence exit propagation; the Solid presence implementation differs structurally and needs its own design.                                                                                                |

## Intentional divergences

### `create*` naming

The primitive API intentionally uses Solid's `create*` naming only (`createMotionValue`,
`createTransform`, `createSpring`, `createScroll`, `createMotionValueEvent`, …). React-style
`use*` aliases are not exported. The exceptions are `useMotion`, the canonical Solid hook
entry point for headless motion, and `usePresence`/`useIsPresent`/`usePresenceData`, which
mirror upstream semantics.

### Strict, kebab-case `style`

`style` accepts Solid's kebab-case `JSX.CSSProperties` (plus motion shorthands like `x`, `y`,
`scale` and `MotionValue`s). CamelCase keys (`backgroundColor`) and unknown properties are
type errors. This follows Solid conventions rather than React's loose camelCase style objects.

### SVG components

Intrinsic tags are classified HTML vs SVG from a known SVG tag list. For custom components,
pass the render type explicitly:

```tsx
const MotionLogo = motion.create(Logo, { type: 'svg' })
```

Upstream infers "SVG component" from a capitalized component name, which is a React-ecosystem
heuristic that doesn't translate to Solid.

### `useDomEvent`

Not ported. It is a thin React-ref wrapper around `addEventListener`. In Solid, attach
listeners directly in JSX, or use the re-exported `addDomEvent` from `motion-dom` together
with `onCleanup` for manual subscriptions.

### `isMotionComponent` / `unwrapMotionComponent`

Not ported. Upstream needs these because React motion components are branded wrapper objects.
`motion.create` here returns an ordinary Solid component, so there is nothing to detect or
unwrap.

### `values` prop, `isValidProp` / `@emotion/is-prop-valid`

Both are React/Framer ecosystem integration points (the Framer canvas, styled-components and
emotion prop forwarding). Neither problem exists in Solid, so neither API is ported. Motion
props are filtered from DOM attributes via an explicit internal list.

### `useAnimation` / `useAnimationControls`

Not ported. Upstream now types these as `LegacyAnimationControls` and recommends the
imperative `useAnimate` pattern instead. The equivalent here is `createAnimate`:

```tsx
const [scope, animate] = createAnimate<HTMLDivElement>()
// ...
animate(scope.current, { x: 100 }, { duration: 0.5 })
```

For orchestrating multiple components, prefer variants (which propagate through the tree) or
shared `MotionValue`s.

### Presence semantics (`safeToRemove`, exit-time reactivity)

Exit timing in this port is owned by the transition-group integration, so
`usePresence()`'s `safeToRemove` is a documented no-op — exiting children are removed when
their exit animations complete, not when userland calls `safeToRemove`.

`useIsPresent()` flips to `false` per child the moment its exit begins. Because Solid
disposes the exiting subtree's reactive owner at that same moment (only the DOM stays alive
for the exit animation), bindings _inside_ the exiting subtree cannot re-render from the
flip. Read the accessor imperatively — from event handlers on the exiting DOM or from
accessors captured outside the boundary. In motion/react the exiting child stays fully live
and re-renders with `isPresent === false`; that model does not map onto Solid's ownership.

### Reorder auto-scroll (viewport scrollport + reveal gate)

Upstream's Reorder auto-scroll scrolls the nearest scrollable ancestor whenever the dragged
pointer comes within 50px of that scrollport's edge (with velocity toward it). Two fixes in
this port diverge from upstream's implementation (`reorder/auto-scroll.ts`):

1. **Document scrollport = viewport.** Upstream derives the edge zones from the scroll
   element's border box. For document scrolling that's wrong whenever body/html don't
   contain their overflowing content (viewport-height app shells): once the page is
   scrolled, `body.getBoundingClientRect().bottom` lands far above the viewport, the edge
   distance turns hugely negative, and the unclamped `intensity²` fires a single
   multi-thousand-px `scrollBy` from a drag anywhere on the page. This is an upstream
   motion/react bug, reproduced verbatim; the port uses `[0, innerWidth/innerHeight]` for
   document-level scrolling.
2. **Reveal gate.** Auto-scroll only runs while the group actually extends past the edge
   being scrolled toward (`canRevealGroupContent`): scrolling only runs while it can reveal
   hidden group content, so a small fully visible list never drags the page. Lists that
   genuinely overflow their scrollport behave exactly like upstream. Without the gate, one
   entry into the edge zone self-sustains without pointer movement (the pan gesture's scroll
   compensation re-fires the drag update on every scroll) until the document's end.

Both are candidates for upstream fixes — if upstream adopts them, the divergence disappears.

## Under consideration

### `AnimatePresence.propagate`

Upstream's `propagate` lets a nested `AnimatePresence` defer to a parent presence so deeply
nested exit animations run when an ancestor is removed. The Solid presence implementation is
structurally different (per-Presence exit registries over transition-group), so this needs
its own design before it can land.
