import { createComponent } from 'solid-js'
import { Dynamic } from '@solidjs/web'
import { MDXContext, useMDXComponents } from './index'
import type { Component } from 'solid-js'
import type { JSX } from '@solidjs/web'

const isComponent = (value: unknown) => typeof value === 'function' && value.name !== 'Fragment'

const htmlAttributes = new Set([
  'class',
  'className',
  'for',
  'htmlFor',
  'style',
  'tabIndex',
  'title',
  'value',
])

function normalizeProps(props: Record<string, unknown>) {
  const normalized: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(props)) {
    normalized[
      htmlAttributes.has(key) ? key : key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
    ] = value
  }
  return normalized
}

function jsx(type: unknown, props: Record<string, unknown> | null) {
  const input = props ?? {}
  if (type === Fragment) return input.children
  if (isComponent(type)) return createComponent(type as Component, input)
  return createComponent(Dynamic, {
    component: type,
    ...normalizeProps(input),
  })
}

export const Fragment = (props: { children?: JSX.Element }) => props.children
export const MDX = jsx
export { jsx, jsx as jsxs, jsx as jsxDEV, MDXContext, useMDXComponents }
