import { createContext } from '@/utils'
import type { ReorderSession } from './session'

export const [injectReorderContext, reorderContextProvider] =
  createContext<ReorderSession<any>>('ReorderContext')
