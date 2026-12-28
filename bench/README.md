# funcy benchmarks

Local, reproducible metrics for the "small and fast" claim. Nothing here is a
substitute for measuring your own workload on real Lambda infrastructure — run it
yourself before drawing conclusions.

## What is measured

| metric       | what it is                                                                                                    | what it is NOT                                                  |
| ------------ | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| bundle       | esbuild bundle of the handler (minified, platform=node, `@aws-sdk/*` external), raw + gzip                    | not a full `node_modules` zip                                   |
| init         | time for a fresh `node` process to import the bundled handler                                                 | not a real lambda cold start (no network, no runtime bootstrap) |
| invoke       | warm in-process invocations of the sample POST event (p50/p99, n=200)                                         | not a full round-trip through API Gateway                       |
| first invoke | the first handler call in that fresh process — includes any lazy bootstrap (e.g. Nest's `NestFactory.create`) | not a real lambda cold start                                    |

All handlers implement the same task: validate a JSON body against a zod schema,
return a typed response, reject invalid input with 400.

## Running

```sh
# handler benchmarks (raw, middy, funcy, hono, express, fastify, nest)
pnpm --filter @refactorthis/funcy-bench bench

# next.js deployable size (slow: runs `next build`)
pnpm --filter @refactorthis/funcy-bench-next build
du -sk bench/next-app/.next/standalone
```

## Contenders

- **raw** — plain handler, hand-written parse/validate, zod only
- **middy** — raw middy with exactly the middleware set funcy's lean default pipeline enables
- **funcy** — `api({ parser: { request: ZodSchema }, handler })`, lean defaults
- **funcy-http** — funcy + `defaultHttpPipeline()` (the batteries-included set)
- **hono** — Hono 5 + `@hono/aws-lambda` adapter + `@hono/zod-validator`
- **express** — Express + `@vendia/serverless-express` (the classic "framework on lambda" pattern)
- **fastify** — Fastify + `serverless-http`
- **nest** — NestJS 12 (express 5 platform) + `@vendia/serverless-express`, app bootstrapped
  lazily on the first invocation (the standard pattern)

## Known funcy overhead

funcy statically imports every middy middleware it _can_ use in `api.pipeline.ts`, so
disabled middlewares (CORS, security headers, etc.) still land in the bundle. This costs
roughly 10% bundle size over raw middy today. Trimming the default import set (or lazy
imports) is a tracked improvement.
