import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { build } from 'vite'

const root = resolve(import.meta.dirname, '../..')
const solidEntry = resolve(root, 'packages/solid/dist/v2/index.mjs')
const solidMiniEntry = resolve(root, 'packages/solid/dist/v2/m.mjs')
const requireFromSolid = createRequire(resolve(root, 'packages/solid/package.json'))
const motionPackagePath = requireFromSolid.resolve('motion/package.json')
const motionPackage = JSON.parse(readFileSync(motionPackagePath, 'utf8'))
const motionRoot = resolve(motionPackagePath, '..')
const reactEntry = resolve(motionRoot, motionPackage.exports['./react'].import)
const reactMiniEntry = resolve(motionRoot, motionPackage.exports['./react-m'].import)
const requireFromMotion = createRequire(motionPackagePath)
const framerPackagePath = requireFromMotion.resolve('framer-motion/package.json')
const framerPackage = JSON.parse(readFileSync(framerPackagePath, 'utf8'))
const budgets = JSON.parse(readFileSync(resolve(import.meta.dirname, 'budgets.json'), 'utf8'))
const expectedMotionVersion = '12.42.0'

if (
  motionPackage.version !== expectedMotionVersion ||
  framerPackage.version !== expectedMotionVersion
) {
  throw new Error(
    `Bundle comparison requires motion and framer-motion ${expectedMotionVersion}; found motion ${motionPackage.version} and framer-motion ${framerPackage.version}`,
  )
}

const frameworkExternals = {
  solid: [/^solid-js(?:\/.*)?$/, /^@solidjs\/(?:web|signals)(?:\/.*)?$/],
  react: [/^react(?:\/.*)?$/, /^react-dom(?:\/.*)?$/],
}

const scenarios = {
  'm-div': {
    solid: `import { m } from ${JSON.stringify(solidEntry)}; export const div = m.div`,
    react: `import { m } from ${JSON.stringify(reactEntry)}; export const div = m.div`,
  },
  'm-subpath-div': {
    solid: `export { div } from ${JSON.stringify(solidMiniEntry)}`,
    react: `export { div } from ${JSON.stringify(reactMiniEntry)}`,
  },
  'motion-div': {
    solid: `import { motion } from ${JSON.stringify(solidEntry)}; export const div = motion.div`,
    react: `import { motion } from ${JSON.stringify(reactEntry)}; export const div = motion.div`,
  },
  'lazy-dommin': {
    solid: lazyEntry(solidEntry, 'domMin'),
    react: lazyEntry(reactEntry, 'domMin'),
  },
  'lazy-domanimation': {
    solid: lazyEntry(solidEntry, 'domAnimation'),
    react: lazyEntry(reactEntry, 'domAnimation'),
  },
  'lazy-dommax': {
    solid: lazyEntry(solidEntry, 'domMax'),
    react: lazyEntry(reactEntry, 'domMax'),
  },
}

function lazyEntry(entry, bundle) {
  return `import { LazyMotion, ${bundle}, m } from ${JSON.stringify(entry)}; export { LazyMotion, ${bundle} }; export const div = m.div`
}

async function measure(name, framework, code) {
  const virtualId = `\0bundle-size:${framework}:${name}`
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    plugins: [
      {
        name: 'bundle-size-entry',
        resolveId(id) {
          return id === virtualId ? virtualId : undefined
        },
        load(id) {
          return id === virtualId ? code : undefined
        },
      },
    ],
    build: {
      write: false,
      minify: 'oxc',
      rolldownOptions: {
        input: virtualId,
        external: frameworkExternals[framework],
        preserveEntrySignatures: 'strict',
        output: { format: 'es', codeSplitting: false },
      },
    },
  })

  const outputs = Array.isArray(result) ? result.flatMap((item) => item.output) : result.output
  const codeOutput = outputs
    .filter((output) => output.type === 'chunk')
    .map((output) => output.code)
    .join('\n')
  const modules = outputs
    .filter((output) => output.type === 'chunk')
    .flatMap((output) =>
      Object.entries(output.modules).map(([id, module]) => ({
        id,
        bytes: module.renderedLength,
      })),
    )
    .sort((a, b) => b.bytes - a.bytes)
  return {
    raw: Buffer.byteLength(codeOutput),
    gzip: gzipSync(codeOutput, { level: 9 }).length,
    modules,
  }
}

let failed = false
const rows = []

for (const [name, scenario] of Object.entries(scenarios)) {
  const [solid, react] = await Promise.all([
    measure(name, 'solid', scenario.solid),
    measure(name, 'react', scenario.react),
  ])
  const budget = budgets[name]
  const withinBudget = solid.raw <= budget.raw && solid.gzip <= budget.gzip
  failed ||= !withinBudget
  rows.push({ name, solid, react, withinBudget })
}

console.log(
  `motion/react ${motionPackage.version}; framework packages are external in both columns. Sizes are Motion-only.`,
)
console.log('Scenario             Solid gzip  React gzip  Delta      Solid/React')
for (const row of rows) {
  const delta = row.solid.gzip - row.react.gzip
  const ratio = row.solid.gzip / row.react.gzip
  console.log(
    `${row.withinBudget ? 'PASS' : 'FAIL'} ${row.name.padEnd(18)} ${String(row.solid.gzip).padStart(10)} ${String(row.react.gzip).padStart(11)} ${String(delta >= 0 ? `+${delta}` : delta).padStart(9)} ${ratio.toFixed(2).padStart(11)}x`,
  )
}

console.log('\nSolid raw/gzip budgets:')
for (const row of rows) {
  const budget = budgets[row.name]
  console.log(
    `${row.name.padEnd(20)} raw=${String(row.solid.raw).padStart(7)}/${String(budget.raw).padEnd(7)} gzip=${String(row.solid.gzip).padStart(7)}/${budget.gzip}`,
  )
}

if (process.env.BUNDLE_SIZE_ANALYZE) {
  for (const row of rows) {
    for (const framework of ['solid', 'react']) {
      console.log(`\n${row.name} largest ${framework} modules:`)
      for (const module of row[framework].modules.slice(0, 15)) {
        console.log(`${String(module.bytes).padStart(7)}  ${module.id.replace(`${root}/`, '')}`)
      }
    }
  }
}

if (failed) process.exitCode = 1
