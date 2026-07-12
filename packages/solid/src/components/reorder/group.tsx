import type { JSX } from '@solidjs/web'
import { createEffect, omit } from 'solid-js'
import { invariant } from '@/utils/is'
import { Motion } from '@/components/motion-max'
import { reorderContextProvider } from './context'
import { createReorderSession } from './session'
import type { ReorderGroupProps } from './types'

export interface SolidReorderGroupProps<V> extends ReorderGroupProps<V> {
  children?: JSX.Element
}

/**
 * Container for a drag-to-reorder list. Provide the current order via
 * `values` and update it from `onReorder`. Children must be `Reorder.Item`s.
 *
 * @example
 * ```tsx
 * const [items, setItems] = createSignal(['a', 'b', 'c'])
 * return (
 *   <Reorder.Group values={items()} onReorder={setItems}>
 *     <For each={items()}>{(item) => (
 *       <Reorder.Item value={item}>{item}</Reorder.Item>
 *     )}</For>
 *   </Reorder.Group>
 * )
 * ```
 */
export default function Group<V>(props: SolidReorderGroupProps<V>) {
  createEffect(
    () => props.values,
    (values) => {
      invariant(Boolean(values), 'Reorder.Group must be provided a values prop')
    },
  )

  let groupEl: HTMLElement | null = null
  const axis = () => props.axis ?? 'y'
  const session = createReorderSession({
    axis,
    values: () => props.values,
    groupRef: () => groupEl,
    onReorder: (values) => props.onReorder(values),
  })
  reorderContextProvider(session)

  const rest = omit(props, 'axis', 'values', 'onReorder', 'as', 'children', 'style')

  return (
    <Motion
      as={props.as ?? 'ul'}
      style={{ 'overflow-anchor': 'none', ...props.style }}
      ref={(el: HTMLElement) => {
        groupEl = el
      }}
      {...rest}
    >
      {props.children}
    </Motion>
  )
}
