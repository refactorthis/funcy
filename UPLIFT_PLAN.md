# funcy Uplift Plan

Positioning: **funcy is the tiny, typed, batteries-included wrapper that makes middy pleasant.**
It is not a framework. Every phase below must either shrink the code, harden the types, or
sharpen that story — nothing else gets in.

Guiding constraints:

- Zero runtime dependencies other than middy packages (drop lodash).
- Schema libraries stay duck-typed (no peer deps on zod/yup).
- The default pipeline should survive a `node --experimental-strip-types` cold-start benchmark
  with numbers we're proud of. If we can't publish honest numbers, we don't ship the claim.

---

## Phase 0 — Baseline & housekeeping (~0.5 day) — ✅ DONE

Goal: a clean, green starting point.

- [x] Verify CI is green on `main` (baseline: 9 test files, 30 passed, 2 skipped); update the
      workflows (pnpm 8 → 10, Node matrix 18/20/21 → 20/22/24 — Node 18 is EOL).
- [x] Repo hygiene: `.aider.*` added to `.gitignore` (aider files, caches, coverage, dist were
      never tracked); fixed root `tsconfig.json` excluding `dist`/`coverage` (stale build
      artifacts were breaking the dts build with TS5055).
- [x] Fix README code-block typos (`async ({ request }) = {` → `=> {`) — 7 occurrences fixed.
- [x] Replace the empty "Performance Comparisons" stub with an honest placeholder;
      Phase 4 fills it with real `bench/` data.

## Phase 1 — Modernize the toolchain (~1–2 days) — ✅ DONE

Goal: current ecosystem, smaller install, correct packaging.

- [x] **Drop `lodash.merge`**: internal `deepMerge` (`core/merge.ts`, ~25 lines) that merges
      plain objects recursively and **replaces** arrays/functions by reference (lodash's
      index-merging of arrays silently mixed user values with defaults). Deleted the
      `logger?: () => Logger` getter hack — `logger` is now a plain `Logger` value.
- [x] Packaging overhauled — **decided: ESM-only**. `@middy/util` v5 has no `require` export,
      so the previous CJS build (`dist/index.cjs`) never actually worked at runtime. Now:
      proper `exports` map, `sideEffects: false`, `engines: >=20`, single ESM build
      (`tsup --format esm --dts`). Verified with Node import smoke test; zero lodash in bundle.
- [x] **middy upgrade — committed as its own commit on the uplift branch (per decision #4,
      single-branch workflow).** Target moved 5 → **7.9.2** (not 6): the plan's "v6" was stale —
      v7 is latest stable, Node 20 is EOL (April 2026), and v7's only relevant breaking changes
      were `http-security-headers` semantics (`poweredBy` is now a boolean "strip the header"
      flag; no custom server string) and `streamifyResponse` (unused). Fallout fixed:
      pipeline test rewritten for v7 semantics + fresh event objects per invocation (middy
      normalizers mutate the event in place — pre-existing gotcha), `engines` now `>=22`,
      CI matrix 22/24. Also replaced the four hand-copied middy option interfaces in
      `api/types.ts` with real package types (`Options` from each middleware) so drift like
      this can't recur.
- [x] zod 4 + yup inference verification **deferred to Phase 2** (type tests land there).
- [x] Replace `package/src/...` absolute-style imports with `@core`/`@api`/`@func` aliases
      across src and tests (added `@func` alias).
- [x] Full `strict` TS: removed `strictFunctionTypes: false`; added `typecheck` script
      (`tsc --noEmit`, scoped to the library — examples are pre-existing breakage, deferred
      to Phase 4) and wired it into `ci`. Typecheck immediately caught two latent bugs:
      `ApiParser` imported from the wrong module, and loose test typings.
- [x] Toolchain bumps: TS 5.9, eslint 9 + typescript-eslint 8 (+ explicit `@eslint/js`),
      vitest 3 + coverage-istanbul 3, vite-tsconfig-paths 5, @types/node 24.
- [x] CI green: lint + strict typecheck + 30 tests + build + Node smoke test.

## Phase 2 — Type-level correctness: the actual product (~2 days) — ✅ DONE

Goal: inference is airtight and _proven_, with an escape hatch.

- [x] **Generics redesigned to the options-object form** (`api<{ request: X; authorizer: Y }>`) —
      but NOT via the naive indexed-access design: testing proved TypeScript cannot
      reverse-infer indexed-access targets (`TTypes['request']` silently degrades to `any`,
      and overload arity-routing also fails). The working design: a **homomorphic mapped
      type** over `keyof TTypes` (`ApiParserSchemas`), which TypeScript reverse-infers
      correctly for one or many keys, plus an intersection with api-level
      `Pick<TApiTypes, 'authorizer' | 'event'>` so api-level types merge into every handler.
      Documented in `types.ts` so nobody "simplifies" it back into the broken form.
- [x] **Type tests** (`package/test/types/inference.test.ts`, run by `pnpm typecheck` via
      `tsc --noEmit` + `expectTypeOf`) covering: zod v3 and v4 request inference, yup
      request inference, path/query inference, response-body compile-time checking
      (`@ts-expect-error` proves mismatches fail), authorizer intersection, explicit escape
      hatch, `ApiTypes` export.
- [x] **Unknown-by-default**: un-schematized inputs are `unknown`, not `any` (consistent,
      type-safe; documented in README "How funcy knows your types").
- [x] **zod v4 support verified**: zod 4 is now the primary devDependency; `zod3` npm alias
      keeps v3 inference asserted in the type tests. Duck types split into
      `Zod3SchemaLike` / `Zod4SchemaLike` / `YupSchemaLike` (zod 4 moved `_input` to
      `_zod.input`). Validator normalizes error details across all three
      (`error.errors` vs `error.issues`, yup strings) and prepends the source
      (`body`/`path`/`querystring`/`response`) to issue paths itself, since zod 4 no longer
      propagates a `path` option.
- [x] CI green: lint + strict typecheck (incl. type tests) + 40 runtime tests + build.

## Phase 3 — Error & observability surface (~1-2 days) — DONE

Goal: errors and logs that feel designed, not defaulted.

- [x] **Replaced @middy/http-error-handler with funcy's own errors middleware**
      (`errors.mware.ts`) — one code path for both formats, one less dependency:
  - 'json' (default): byte-for-byte backwards-compatible body shape (`{ message, details }`
    for validation errors, raw message otherwise; generic 500 with no internals for
    unexpected errors).
  - 'problem': RFC 9457 Problem Details (`application/problem+json`) with
    `type`/`title`/`status`/`detail`/`details`; opt in via `http.errors: 'problem'`.
- [x] **No more unconditional detail leak**: response-validation 500s now omit the body
      by default (`expose: true` was previously unconditional); validation details appear
      in the response only with `monitoring.logLevel: 'debug'`. They are always logged.
- [x] Validator attaches structured `details` to the HttpError (middy's `createError`
      drops unknown option properties — discovered and documented in code).
- [x] **`onError` hook implemented** (was a `TODO`): called with the raw error before any
      response is built or logged — for external reporting (Sentry etc.).
- [x] **Timeout response is configurable** (`function.timeoutResponse`): the api
      integration defaults to 408 _with a warn log_ (previously silent); the non-http
      `func()` integration no longer wrongly returns an HTTP 408 object (latent bug).
- [x] New tests: `errors.test.ts` (json shape, problem format, detail hiding, onError
      hook); validation tests updated for the secure default; 48 runtime tests green.

## Phase 4 — Docs, examples, proof (~2 days)

Goal: the "small and simple" claim becomes evidence.

- [ ] **Benchmark for real**: cold-start init time + bundle size + p99 handler overhead,
      comparing (a) raw handler, (b) raw middy with same middleware, (c) funcy, (d) Hono on
      Lambda. Publish the harness in `bench/` so anyone can rerun it. Fill the README
      "Performance" section with these numbers.
- [ ] README uplift:
  - "Why funcy?" section: tiny, no framework, typed handlers, makes middy ergonomic —
    address the honest "why not Hono?" question directly.
  - Fix typos, remove stubs, tighten prose.
- [ ] Update examples: SST v3 example, one plain Function URL example, one zod-to-OpenAPI
      example (code-first OpenAPI from your parser schemas is a free win — the schemas
      already exist).
- [ ] Keep docs in a single README (part of the small-library identity). No docs site yet.

## Phase 5 — Release 1.0 (~0.5 day)

- [ ] semantic-release is already wired: cut `1.0.0`, npm provenance enabled.
- [ ] Tag the README as stable; state the support policy (Node LTS, zod current, middy current).
- [ ] Post-1.0 backlog (explicitly out of scope now): API Gateway v1 events, `route()` helper
      for proxy+ path dispatch, SQS/S3/Dynamo/EventBridge `func` integrations, HATEOAS.

---

## Decisions

1. **Yup support** — ✅ DECIDED: keep. Nearly free behind duck typing; add type tests
   asserting yup inference in Phase 2 (zod 3, zod 4, and yup all covered).
2. **Generic shape** — ✅ DECIDED: options-object generic for 1.0,
   e.g. `api<{ request: X; authorizer: Y }>(...)`. Positional list remains supported
   internally; the public surface uses the object form.
3. **Problem Details (RFC 9457)** — ✅ DECIDED: in. Opt-in via `http.errors: 'problem'`,
   ~50 LOC, Phase 3.
4. **middy v6 timing** — ✅ DECIDED: own PR, immediately after Phase 1.
