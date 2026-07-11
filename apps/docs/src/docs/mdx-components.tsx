// MDX emits native element names through its component map. Solid's compiled
// dynamic component path expects those entries to be callable, so keep these
// tiny wrappers in TSX where vite-plugin-solid can generate hydration keys.

import { MDXProvider } from './mdx-runtime'
import { CodeBlock } from './components/Code'
import { highlight } from './highlighter'
import { Example } from './components/Example'
import { InstallCommand } from './components/InstallCommand'
import type { JSX } from '@solidjs/web'

const nativeMdxComponents = {
  h1: (props: JSX.IntrinsicElements['h1']) => <h1 {...props} />,
  h2: (props: JSX.IntrinsicElements['h2']) => <h2 {...props} />,
  h3: (props: JSX.IntrinsicElements['h3']) => <h3 {...props} />,
  h4: (props: JSX.IntrinsicElements['h4']) => <h4 {...props} />,
  p: (props: JSX.IntrinsicElements['p']) => <p {...props} />,
  a: (props: JSX.IntrinsicElements['a']) => <a {...props} />,
  pre: (props: JSX.IntrinsicElements['pre']) => <pre {...props} />,
  code: (props: JSX.IntrinsicElements['code']) => <code {...props} />,
  span: (props: JSX.IntrinsicElements['span']) => <span {...props} />,
  div: (props: JSX.IntrinsicElements['div']) => <div {...props} />,
  ul: (props: JSX.IntrinsicElements['ul']) => <ul {...props} />,
  ol: (props: JSX.IntrinsicElements['ol']) => <ol {...props} />,
  li: (props: JSX.IntrinsicElements['li']) => <li {...props} />,
  strong: (props: JSX.IntrinsicElements['strong']) => <strong {...props} />,
  em: (props: JSX.IntrinsicElements['em']) => <em {...props} />,
  blockquote: (props: JSX.IntrinsicElements['blockquote']) => <blockquote {...props} />,
  hr: (props: JSX.IntrinsicElements['hr']) => <hr {...props} />,
  table: (props: JSX.IntrinsicElements['table']) => <table {...props} />,
  thead: (props: JSX.IntrinsicElements['thead']) => <thead {...props} />,
  tbody: (props: JSX.IntrinsicElements['tbody']) => <tbody {...props} />,
  tr: (props: JSX.IntrinsicElements['tr']) => <tr {...props} />,
  th: (props: JSX.IntrinsicElements['th']) => <th {...props} />,
  td: (props: JSX.IntrinsicElements['td']) => <td {...props} />,
  figure: (props: JSX.IntrinsicElements['figure']) => <figure {...props} />,
  figcaption: (props: JSX.IntrinsicElements['figcaption']) => <figcaption {...props} />,
}

export const mdxComponents = {
  ...nativeMdxComponents,
  Example,
  CodeBlock,
  InstallCommand,
}

export { MDXProvider }

export { highlight }
