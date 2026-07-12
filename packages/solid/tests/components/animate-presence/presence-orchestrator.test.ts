import { createRoot } from 'solid-js'
import { describe, expect, it } from 'vitest'
import { createPresenceOrchestrator } from '@/components/animate-presence/presence'

function createTree() {
  const root = document.createElement('div')
  const child = document.createElement('div')
  root.append(child)
  return { child, root }
}

describe('presence orchestrator', () => {
  it('snapshots children before pop-layout hooks and exit work', async () => {
    await createRoot(async (dispose) => {
      const calls: string[] = []
      const { child, root } = createTree()
      const presence = createPresenceOrchestrator(
        { onExitComplete: () => calls.push('complete') },
        {
          beforeExit: () => calls.push('before-root-exit'),
          afterExit: () => calls.push('after-root-exit'),
        },
      )
      presence.register(child, {
        snapshot: (isPresent) => calls.push(`snapshot:${isPresent}`),
        exit: async () => {
          calls.push('exit')
        },
        enter: () => calls.push('enter'),
      })

      await presence.exit(root)

      expect(calls).toEqual([
        'snapshot:false',
        'before-root-exit',
        'exit',
        'after-root-exit',
        'complete',
      ])
      dispose()
    })
  })

  it('defers entry until children have registered', async () => {
    await createRoot(async (dispose) => {
      const calls: string[] = []
      const { child, root } = createTree()
      const presence = createPresenceOrchestrator({})

      presence.enter(root)
      presence.register(child, {
        snapshot: () => {},
        exit: () => Promise.resolve(),
        enter: () => calls.push('enter'),
      })

      expect(calls).toEqual([])
      await Promise.resolve()
      expect(calls).toEqual(['enter'])

      presence.enter(root)
      await Promise.resolve()
      expect(calls).toEqual(['enter'])
      dispose()
    })
  })

  it('removes pending entry work when a child unregisters', async () => {
    await createRoot(async (dispose) => {
      const calls: string[] = []
      const { child, root } = createTree()
      const presence = createPresenceOrchestrator({})
      const unregister = presence.register(child, {
        snapshot: () => {},
        exit: () => Promise.resolve(),
        enter: () => calls.push('enter'),
      })

      presence.enter(root)
      unregister()
      await Promise.resolve()

      expect(calls).toEqual([])
      dispose()
    })
  })
})
