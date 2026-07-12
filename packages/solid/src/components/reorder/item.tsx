import type { JSX } from '@solidjs/web'
import { omit, onCleanup, untrack } from 'solid-js'
import { invariant } from '@/utils/is'
import { Motion } from '@/components/motion-max'
import { createTransform } from '@/primitives/create-transform'
import { injectReorderContext } from './context'
import { createDefaultMotionValue } from './utils'
import type { ReorderItemProps } from './types'

export interface SolidReorderItemProps<V> extends ReorderItemProps<V> {
  children?: JSX.Element
}

/**
 * A draggable child of `Reorder.Group`. Identified by its `value`, which
 * must be a member of the enclosing group's `values` array.
 *
 * @example
 * ```tsx
 * <Reorder.Item value={todo} as="li">
 *   {todo.label}
 * </Reorder.Item>
 * ```
 */
export default function Item<V>(props: SolidReorderItemProps<V>) {
  const context = injectReorderContext()
  invariant(Boolean(context), 'Reorder.Item must be a descendant of Reorder.Group')

  const axis = context.axis
  const userStyle = () => props.style ?? {}
  // Seed the drag MotionValues once from the initial style (intentional
  // one-time read — these are driven by the gesture afterwards, not by
  // `props.style`), so untrack to avoid the 2.0 strict-read warning.
  const point = {
    x: createDefaultMotionValue(untrack(() => userStyle().x)),
    y: createDefaultMotionValue(untrack(() => userStyle().y)),
  }
  const zIndex = createTransform([point.x, point.y], ([x, y]) => (x || y ? 1 : 'unset'))
  let isDragging = false
  onCleanup(() => {
    if (isDragging) context.endDrag()
  })

  // Every key set below is stripped from the spread so internals always win —
  // upstream Item.tsx achieves the same by placing them after `{...props}`.
  // dragElastic/dragMomentum are deliberately not controlled here — they flow
  // through the spread and fall back to the drag gesture's own defaults, as
  // upstream.
  const rest = omit(
    props,
    'value',
    'as',
    'style',
    'drag',
    'layout',
    'layoutDependency',
    'dragSnapToOrigin',
    'onDrag',
    'onDragStart',
    'onDragEnd',
    'onLayoutMeasure',
    'children',
  )

  return (
    <Motion
      as={props.as ?? 'li'}
      // Mirror framer-motion: suppress the native HTML5 drag image so it can't
      // fight the pointer-driven reorder. Omitted when dragging is disabled.
      // `draggable` is an enumerated attribute, not boolean — emit the string
      // "false" so it serializes (Solid 2.0 drops boolean `false` attrs, which
      // would otherwise omit it under SSR; framer/React emit draggable="false").
      draggable={props.dragListener === false ? undefined : 'false'}
      layout={props.layout ?? true}
      layoutDependency={context.values()}
      drag={props.drag ?? axis()}
      dragSnapToOrigin
      style={{ ...userStyle(), x: point.x, y: point.y, 'z-index': zIndex }}
      onLayoutMeasure={(measured, prevMeasured) => {
        context.registerItem(props.value, measured)
        props.onLayoutMeasure?.(measured, prevMeasured)
      }}
      onDragStart={(event, gesturePoint) => {
        isDragging = true
        props.onDragStart?.(event, gesturePoint)
      }}
      onDrag={(event, gesturePoint) => {
        const a = axis()
        const offset = point[a].get()
        const velocity = gesturePoint.velocity[a]
        context.updateOrder(props.value, offset, velocity)
        context.autoScroll(gesturePoint.point[a], velocity)
        props.onDrag?.(event, gesturePoint)
      }}
      onDragEnd={(event, gesturePoint) => {
        isDragging = false
        context.endDrag()
        props.onDragEnd?.(event, gesturePoint)
      }}
      ignoreStrict
      {...rest}
    >
      {props.children}
    </Motion>
  )
}
