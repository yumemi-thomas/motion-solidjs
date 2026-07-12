# Changelog

## 0.7.0-beta.4

### Fixed

- **Dragging a Reorder item no longer slams the page to the bottom.** Two
  fixes to the auto-scroll ported from upstream:
  - Document-level auto-scroll derives its edge zones from the viewport, not
    from `body`'s border box. In app shells where content overflows a
    viewport-height body (this docs site included), the body rect put the
    "bottom edge" thousands of px off-screen once scrolled, so the unclamped
    `intensity²` fired a single ~70,000px `scrollBy` from a drag anywhere on
    the page. This is an upstream motion/react bug reproduced verbatim.
  - Deliberate divergence: auto-scroll only runs while scrolling can reveal
    more of the group (`canRevealGroupContent`). A small fully visible list
    on a long page never scrolls the document; lists that genuinely overflow
    their scrollport keep auto-scrolling exactly like upstream.

## 0.7.0-beta.3

### Fixed

- `whileTap` never deactivated after a drag (items stayed stuck at their pressed
  scale, e.g. `Reorder.Item` keeping `scale: 1.04` forever). Gesture features now
  mount in upstream's order (`drag` before `tap`), so the drag lock is released
  before the press gesture's end handler checks `isDragActive()`. This also
  restores `onTap`/`onTapCancel` firing after a drag.

### Changed

- `Reorder` parity sweep against motion/react:
  - `checkReorder` returns the order unchanged when instantaneous velocity is 0
    (upstream behaviour; the offset-direction fallback is removed).
  - `Reorder.Item` no longer forces `dragElastic: 0.5` / `dragMomentum: true` —
    both now inherit the drag gesture defaults (`0.35` elastic), like upstream.
  - `Reorder.Item`'s internal props (`dragSnapToOrigin`, `layoutDependency`,
    `layout`, `style`, drag handlers) always win over the user prop spread,
    matching upstream's prop precedence.
- New browser-mode regression coverage: reorder on scrolled pages (scroll
  between mount and drag, scroll-back-up after a reorder) and `whileTap` reset
  after both reordering and plain drags.

## 0.7.0-beta.0

Solid 2.0 release line — published under the `next` dist-tag (`npm i motion-solidjs@next`).
The `latest` tag stays on the Solid 1.x line (0.6.x).

### Changed

- **BREAKING: requires Solid 2.0.** Peer dependencies are now
  `solid-js@^2.0.0-beta.17` and `@solidjs/web@^2.0.0-beta.17`; web projects must set
  `"jsxImportSource": "@solidjs/web"`. The build ships as `dist/v2`; both the `.` and
  `./v2` exports serve it (the 1.x `./v1` export lives on the 0.6.x line).
- Full internal migration to the Solid 2.0 reactivity model: split
  `createEffect(compute, apply)`, `onSettled` lifecycles, context-as-provider,
  microtask batching, and per-render-root event delegation (Portal content inside
  `AnimatePresence` now receives events under 2.0's delegation model).

### Added

- `<AnimatePresence anchorY="top" | "bottom">` — vertical anchoring for `popLayout`
  exits, alongside `anchorX` (ports the motion/react option).
- `<MotionConfig skipAnimations>` — tree-scoped instant completion of all animations,
  for E2E and visual-regression testing (ports the motion/react option).
- `createSpring(source, { skipInitialAnimation })` — jump on the first source change
  instead of animating to it; new exported `CreateSpringOptions` type.
- `API-DIVERGENCES.md` — documents every intentional API difference from motion/react
  (naming, styling, presence semantics, omitted React-specific APIs).
- Test-parity sweep against motion/react's suite (~66 ported cases): AnimatePresence
  orchestration (rapid key switches, exit-variant propagation, `mode="wait"`
  exclusivity), the `will-change` lifecycle incl. SSR output, and previously untested
  primitives (`createCycle`, `createAnimationFrame`, `createVelocity` tracking,
  `createAnimate` scope lifecycle). The client suite runs under a zero-tolerance
  Solid diagnostics guard: any reactivity misuse diagnostic fails the test.

### Fixed

- `useIsPresent()` / `usePresence()` now flip to `false` when `<AnimatePresence>`
  begins exiting the component (per child — still-present siblings keep reading
  `true`). Note: bindings inside an exiting subtree cannot re-render under Solid's
  ownership model; read the accessor imperatively (see `API-DIVERGENCES.md`).
- `MotionConfig isStatic` no longer creates or mounts projection nodes — static trees
  carry no layout-projection infrastructure, matching motion/react.

## 0.6.0

### Changed

- Upgraded `motion`/`motion-dom` to `^12.42.0`.

### Fixed

- **Drag and pan gestures now end from the capture phase**, so a descendant that calls
  `stopPropagation()` in its own `pointerup`/`pointercancel` handler can no longer
  strand an in-flight gesture (ports [motiondivision/motion#3731](https://github.com/motiondivision/motion/pull/3731),
  issue #2794). The matching press-gesture fix and the `removeEventListener` options
  fix arrive through the motion-dom 12.42.0 upgrade. Pinned by a regression test where
  a child stops `pointerup` propagation and `onDragEnd` must still fire.
- Confirmed (with a regression test) that AnimatePresence does not get stuck when a
  child unmounts mid-exit — the motion/react failure mode fixed in
  [motiondivision/motion#3707](https://github.com/motiondivision/motion/pull/3707)
  (issue #3243) is unreachable here, because an exiting subtree's reactive owner is
  disposed while the transition group holds its DOM.

## 0.5.0

### Fixed

- **Style-prop updates no longer go stale after repeated changes.** Solid's `mergeProps`
  wraps the component spread in a memo that observes the same prop signals as the
  internal option-update pipeline, and sibling observers re-run in unstable order
  (Solid swap-removes observers on unsubscribe). Whenever the spread memo ran first it
  painted attrs built from stale values — in practice, the 2nd or 3rd consecutive
  `style` change on an element could render the previous state. The update pipeline is
  now a memo the attrs build reads, making the ordering topological and removing the
  race entirely. Pinned by regression tests that exercise four consecutive changes.

### Changed

- `createTime()` now pauses when the surrounding `MotionConfig` has `isStatic`,
  matching `useTime` in motion/react.
- Variant ownership is resolved identically by the initial-paint path and the
  style-ownership filter (one shared resolver). Three divergences fixed: values inside
  `transitionEnd` now count as animation-owned when filtering `style`; a CSS
  `transition` style prop is no longer treated as animation-owned just because the
  variant carries a transition config; and the filter resolves function variants with
  the presence-aware `custom` (`custom` prop, falling back to `AnimatePresence`'s).
- Internal code health: `values.ts` split into one-primitive-per-file modules, shared
  gesture feature base class, per-feature definition entries composing the bundles,
  the Solid-specific drag layout-shift compensator extracted from the upstream port,
  and upstream-source drift-check headers on the ported drag/pan/constraints files.
  No public API changes. Bundle sizes are unchanged (bare `m` 16.3 kB, `m` +
  `domAnimation` 37.1 kB, `motion.div` page 51.7 kB min+gzip).
- The connection gate (deferring initial animations for elements mounted
  off-document) is now covered by real-browser regression tests pinning both its
  hold-until-connected and bounded-flush behaviors.

## 0.4.0

### Added

- `createMotionValueSignal(mv)` — mirror a `MotionValue` into a Solid signal for use in
  tracked scopes (`createMemo`, JSX, effects), with owner-scoped cleanup. This is the
  deliberate bridge from motion's frameloop into Solid's reactive graph.
- `MotionCreateOptions` is now exported.

### Changed

- **Gestures stay mounted when their prop is removed** (motion/react parity). Previously
  removing e.g. `whileHover` detached the hover listeners; now the gesture stays mounted
  and its dispatch becomes a no-op through the animation state's removed-value handling.
- Internals now delegate to motion-dom throughout: the animation state machine
  (`createAnimationState`), value tracking and style rendering (`VisualElement`), the
  feature lifecycle (`Feature` + `setFeatureDefinitions`), style precedence
  (`copyRawValuesOnly` spread-ordering semantics), and the drag lock (`setDragLock`).
  No public API changes; ~2,800 lines of forked code removed.
- Bundle sizes (minified + gzip): `motion.div` page 53.7 → 51.8 kB, `m` + LazyMotion
  (`domAnimation`) 39.1 → 37.1 kB, bare `m` 16.8 → 16.3 kB.

### Fixed

- Forced static styles (e.g. `opacity`/transforms under `layout`) now seed the initial
  paint correctly and keep rendering after updates.
- A static `style` value for a key owned by `initial`/`animate` no longer overrides the
  animation origin in edge cases around the first paint (style precedence now matches
  motion/react's spread ordering exactly).
