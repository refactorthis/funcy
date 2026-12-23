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

## Phase 1 — Modernize the toolchain (~1–2 days)

Goal: current ecosystem, smaller install, correct packaging.

- [ ] **Drop `lodash.merge`**: add internal `deepMerge` (~30 lines) that assigns functions by
      reference. This also lets us delete the `logger?: () => Logger` getter hack in
      `core/types.ts` and simplify `defaults` merging in `api.ts` / `func.ts`.
- [ ] Upgrade middy 5 → 6 (check breaking changes: Node >=20, ESM-first, any middleware API
      changes). Re-run full integration suite.
- [ ] Upgrade zod 3 → 4 and re-verify duck typing (`_input`, `parseAsync`) — add tests that
      assert inference works under **both** zod 3 and 4. Keep yup support (it's nearly free
      behind duck typing) but demote it to "supported" rather than featured.
- [ ] Packaging:
  - add `exports` map (`import` / `require` / `types` conditions),
  - `sideEffects: false` for tree-shaking,
  - fix `engines` to `>=20`,
  - replace `package/src/...` absolute-style imports with `@core`/`@api` aliases everywhere
    (currently inconsistent: `validator.mware.ts` uses `package/src/core`),
  - enable full `strict` TS (drop `strictFunctionTypes: false`).
- [ ] TS 5.9+, eslint 9 flat config (already flat — just bump), vitest 3.

## Phase 2 — Type-level correctness: the actual product (~2 days)

Goal: inference is airtight and _proven_, with an escape hatch.

- [ ] Add type tests (`expectTypeOf` from vitest) covering:
  - `request` / `path` / `query` / `response` inferred from zod schemas,
  - same for yup schemas,
  - `authorizer` from `createApi<T>()`,
  - handler return checked against the `response` schema type (compile-time mismatch =
    error, not runtime 500),
  - explicit generic escape hatch still works.
- [ ] Re-order handler generics so the inference-dominant ones lead (currently
      `TResponse` first, which is awkward for explicit annotation). Decide:
      single options-object generic `api<{ request: X; response: Y }>` vs positional —
      prefer the object form for 1.0 if it simplifies.
- [ ] Document the inference rules in the README ("how funcy knows your types").
- [ ] CI gate: type tests run on every push; a regression to `any` fails the build.

## Phase 3 — Error & observability surface (~1–2 days)

Goal: errors and logs that feel designed, not defaulted.

- [ ] Structured error shape: consistent `{ message, details }` body for validation failures.
- [ ] Optional **Problem Details** responses (RFC 9457, `application/problem+json`) — small,
      differentiating, opt-in via `http.errors: 'problem' | 'json'`.
- [ ] **Don't leak schema details in prod by default**: `expose: true` on validation 500s is
      currently unconditional. Gate behind an option (default: details only in `logLevel: 'debug'`).
- [ ] Implement the `onError` hook (currently a `// TODO` in `core/types.ts`).
- [ ] Make `timeoutEarlyResponse` (408) configurable and logged, not silent.
- [ ] Keep monitoring options as-is; they're well-designed. Only change: logger is now a plain
      value (see Phase 1), so `monitoring.logger?: Logger | (() => Logger)`.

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
