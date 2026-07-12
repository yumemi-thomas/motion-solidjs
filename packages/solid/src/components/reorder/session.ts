import { createRenderEffect, onCleanup, type Accessor } from 'solid-js'
import type { Box } from 'motion-utils'
import { createAutoScrollSession } from './auto-scroll'
import { checkReorder, compareMin } from './utils'
import type { ItemData } from './types'

export interface ReorderSession<T> {
  axis: Accessor<'x' | 'y'>
  values: Accessor<T[]>
  registerItem(item: T, layout: Box): void
  updateOrder(item: T, offset: number, velocity: number): void
  autoScroll(pointerPosition: number, velocity: number): void
  endDrag(): void
}

interface ReorderSessionOptions<T> {
  axis: Accessor<'x' | 'y'>
  values: Accessor<T[]>
  groupRef: Accessor<HTMLElement | null>
  onReorder(values: T[]): void
}

/** Own the measured order and drag lifecycle for one Reorder.Group. */
export function createReorderSession<T>(options: ReorderSessionOptions<T>): ReorderSession<T> {
  let order: Array<ItemData<T>> = []
  let isReordering = false
  const autoScroll = createAutoScrollSession()
  onCleanup(() => autoScroll.end())

  createRenderEffect(
    () => options.values(),
    () => {
      if (!isReordering) order = []
    },
  )

  return {
    axis: options.axis,
    values: options.values,
    registerItem(value, layout) {
      const values = options.values()
      if (!values.includes(value)) return
      const axis = options.axis()
      const index = order.findIndex((entry) => value === entry.value)
      if (index === -1) order.push({ value, layout: layout[axis] })
      else order[index].layout = layout[axis]
      order.sort(compareMin)
    },
    updateOrder(item, offset, velocity) {
      if (isReordering) return
      const previousOrder = order
      const nextOrder = checkReorder(previousOrder, item, offset, velocity)
      if (previousOrder === nextOrder) return

      isReordering = true
      order = nextOrder
      const currentValues = options.values()
      const nextValues = [...currentValues]

      // Apply the measured swap to the full values array so unmeasured items
      // in virtualized lists retain their relative positions.
      for (let index = 0; index < nextOrder.length; index++) {
        if (previousOrder[index].value === nextOrder[index].value) continue
        const from = currentValues.indexOf(previousOrder[index].value)
        const to = currentValues.indexOf(nextOrder[index].value)
        if (from !== -1 && to !== -1) {
          ;[nextValues[from], nextValues[to]] = [nextValues[to], nextValues[from]]
        }
        break
      }

      options.onReorder(nextValues)
      queueMicrotask(() => {
        isReordering = false
      })
    },
    autoScroll(pointerPosition, velocity) {
      const axis = options.axis()
      autoScroll.update(options.groupRef(), pointerPosition, axis, velocity)
    },
    endDrag: () => autoScroll.end(),
  }
}
