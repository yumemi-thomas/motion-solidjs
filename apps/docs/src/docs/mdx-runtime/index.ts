import { createComponent, createContext, useContext } from 'solid-js'
import { Dynamic, isServer } from '@solidjs/web'
import type { Component } from 'solid-js'
import type { JSX } from '@solidjs/web'

export const MDXContext = createContext<Record<string, Component>>({})

export function MDXProvider(props: {
  components?: Record<string, Component>
  children?: JSX.Element
}) {
  const parent = useContext(MDXContext)
  return createComponent(MDXContext, {
    value: { ...parent, ...props.components },
    get children() {
      return props.children
    },
  })
}

export function useMDXComponents(components?: Record<string, Component>) {
  return { ...useContext(MDXContext), ...components }
}

export { Dynamic, isServer }
