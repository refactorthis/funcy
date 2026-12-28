#!/usr/bin/env node
/**
 * funcy benchmark — local, reproducible metrics for the "small and fast" claim.
 *
 * What each number is (and is not):
 *  - bundle size: esbuild bundle (minified, platform=node, @aws-sdk external) and its
 *    gzip — what a lambda deployment actually ships. NOT a full node_modules zip.
 *  - init time: time for a fresh `node` process to import the bundled handler —
 *    a proxy for lambda cold-start init. NOT a real lambda cold start (no network,
 *    no runtime bootstrap).
 *  - invoke: warm in-process handler invocations (p50/p99) for the sample POST event.
 *
 * Run with: pnpm --filter @refactorthis/funcy-bench bench
 */
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { performance } from 'node:perf_hooks'

const here = path.dirname(fileURLToPath(import.meta.url))
const benchRoot = path.resolve(here, '..')
const outDir = path.join(benchRoot, 'dist')
mkdirSync(outDir, { recursive: true })

const TARGETS = ['raw', 'middy', 'funcy', 'funcy-http', 'hono', 'express', 'fastify', 'nest']

const RUNS_INIT = 15
const RUNS_INVOKE = 200

// optional runtime deps that frameworks dynamically import; they must stay external
const EXTRA_EXTERNALS = {
  nest: [
    'class-validator',
    'class-transformer',
    '@nestjs/websockets/*',
    '@nestjs/microservices/*',
    '@nestjs/microservices',
  ],
}

const bundle = async (name) => {
  // cjs: several middy dependencies require node builtins at runtime, which the
  // esm cjs-interop shim cannot do; .cjs keeps node happy inside a type:module package
  const outfile = path.join(outDir, `${name}.cjs`)
  const result = await build({
    entryPoints: [path.join(benchRoot, 'src', `${name}.ts`)],
    outfile,
    bundle: true,
    minify: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    external: ['@aws-sdk/*', 'aws-sdk', ...(EXTRA_EXTERNALS[name] ?? [])],
    sourcemap: false,
    logLevel: 'silent',
    metafile: true,
  })
  const bytes = Buffer.byteLength(readFileSync(outfile))
  const gzipBytes = gzipSync(readFileSync(outfile)).byteLength
  return { outfile, bytes, gzipBytes }
}

// ---- init time: fresh node process, time-to-import the bundle --------------
const measureInit = async (outfile, runs = RUNS_INIT) => {
  const times = []
  const script = `import { performance } from 'node:perf_hooks'; const t0 = performance.now(); await import(${JSON.stringify(outfile)}); process.stdout.write(String(performance.now() - t0))`
  for (let i = 0; i < runs; i++) {
    const started = performance.now()
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      encoding: 'utf8',
      cwd: benchRoot,
    })
    const wall = performance.now() - started
    const inProcess = Number(result.stdout)
    if (!Number.isFinite(inProcess)) {
      throw new Error(`init probe failed for ${outfile}: ${result.stderr}`)
    }
    // report both: in-process import cost, and wall time including process spawn
    times.push({ inProcess, wall })
  }
  return {
    inProcessMedian: median(times.map((t) => t.inProcess)),
    wallMedian: median(times.map((t) => t.wall)),
  }
}

// ---- warm invoke: handler runs the sample event in a fresh process ---------
const measureInvoke = async (outfile, name, runs = RUNS_INVOKE) => {
  const script = `
    import { performance } from 'node:perf_hooks'
    const { handler } = await import(${JSON.stringify(outfile)})
    const makeEvent = () => ({
      version: '2.0', routeKey: 'POST /customers', rawPath: '/customers',
      rawQueryString: '',
      headers: { 'content-type': 'application/json' },
      requestContext: { http: { method: 'POST', path: '/customers', protocol: 'HTTP/1.1' } },
      isBase64Encoded: false,
      body: JSON.stringify({ name: 'Ada Lovelace', age: 36 }),
    })
    const ctx = { callbackWaitsForEmptyEventLoop: false, getRemainingTimeInMillis: () => 30000 }
    // cold first invoke (includes any lazy bootstrap, e.g. Nest)
    const coldStart = performance.now()
    const cold = await handler(makeEvent(), ctx)
    const coldMs = performance.now() - coldStart
    if (cold.statusCode !== 200) throw new Error('unexpected cold status ' + cold.statusCode)
    // warmup
    for (let i = 0; i < 10; i++) await handler(makeEvent(), ctx)
    const durations = []
    for (let i = 0; i < ${runs}; i++) {
      const t0 = performance.now()
      const response = await handler(makeEvent(), ctx)
      durations.push(performance.now() - t0)
      if (response.statusCode !== 200) throw new Error('unexpected status ' + response.statusCode)
    }
    process.stdout.write(JSON.stringify({ cold: coldMs, durations }))
  `
  // bundle task.js helpers too (esm import of TS won't work in plain node)
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    encoding: 'utf8',
    cwd: benchRoot,
  })
  if (result.status !== 0) {
    throw new Error(`invoke probe failed for ${name}: ${result.stderr}`)
  }
  const { cold, durations } = JSON.parse(result.stdout)
  return {
    cold,
    p50: percentile(durations, 50),
    p99: percentile(durations, 99),
    mean: durations.reduce((a, b) => a + b, 0) / durations.length,
  }
}

const median = (arr) => percentile(arr, 50)
const percentile = (arr, p) => {
  const sorted = [...arr].sort((a, b) => a - b)
  const idx = Math.ceil((p / 100) * sorted.length) - 1
  return sorted[Math.max(0, Math.min(idx, sorted.length - 1))]
}

const kb = (bytes) => (bytes / 1024).toFixed(1) + ' KB'
const ms = (n) => (n < 10 ? n.toFixed(2) : n.toFixed(1)) + ' ms'

// ---- run -------------------------------------------------------------------
const results = []
for (const name of TARGETS) {
  process.stdout.write(`bench: ${name}... `)
  const { outfile, bytes, gzipBytes } = await bundle(name)
  const init = await measureInit(outfile)
  const invoke = await measureInvoke(outfile, name)
  results.push({ name, bytes, gzipBytes, init, invoke })
  process.stdout.write(
    `${kb(bytes)} (${kb(gzipBytes)} gzip), init ${ms(init.inProcessMedian)}, p99 ${ms(invoke.p99)}\n`,
  )
}

// relative to raw baseline
const base = results[0]
const fmtRel = (v, b) => `${ms(v)} (${(v / b).toFixed(1)}x)`

console.log('\n| handler | bundle | gzip | init (import) | cold invoke | invoke p50 | invoke p99 |')
console.log('| --- | --- | --- | --- | --- | --- | --- |')
for (const r of results) {
  console.log(
    `| ${r.name} | ${kb(r.bytes)} | ${kb(r.gzipBytes)} | ${ms(r.init.inProcessMedian)} | ${ms(r.invoke.cold)} | ${fmtRel(r.invoke.p50, 1)} | ${fmtRel(r.invoke.p99, 1)} |`,
  )
}

writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(results, null, 2))
console.log(`\nraw data: bench/dist/results.json`)
