/**
 * Type-level tests: prove funcy's inference is airtight.
 *
 * These run under `pnpm typecheck` (tsc --noEmit) — a regression to `any` fails CI.
 * expectTypeOf assertions are compile-time only; at runtime they are no-ops.
 */
import { describe, expectTypeOf, it } from 'vitest'
import { z } from 'zod'
import { z as z3 } from 'zod3'
import * as yup from 'yup'
import { api, createApi, res } from '@api'
import type { ApiTypes } from '@api'

const ZodRequest = z.object({ name: z.string(), age: z.number() })
const ZodResponse = z.object({ id: z.string() })
const ZodPath = z.object({ tenantId: z.string() })
const ZodQuery = z.object({ take: z.number() })

const YupRequest = yup.object({ name: yup.string().required() })

interface CustomAuthorizer {
  jwt: { claims: { tenantId: string } }
}

describe('inference: zod', () => {
  it('infers request type from request schema', () => {
    api({
      parser: { request: ZodRequest },
      handler: ({ request }) => {
        expectTypeOf(request).toEqualTypeOf<{ name: string; age: number }>()
        return res.ok()
      },
    })
  })

  it('infers response type from response schema', () => {
    api({
      parser: { response: ZodResponse },
      handler: () => {
        return res.ok({ id: '123' })
      },
    })
  })

  it('infers path and query types', () => {
    api({
      parser: { path: ZodPath, query: ZodQuery },
      handler: ({ path, query }) => {
        expectTypeOf(path).toEqualTypeOf<{ tenantId: string }>()
        expectTypeOf(query).toEqualTypeOf<{ take: number }>()
        return res.ok()
      },
    })
  })

  it('infers multiple types at once', () => {
    api({
      parser: { request: ZodRequest, response: ZodResponse, path: ZodPath, query: ZodQuery },
      handler: ({ request, path, query }) => {
        expectTypeOf(request).toEqualTypeOf<{ name: string; age: number }>()
        expectTypeOf(path).toEqualTypeOf<{ tenantId: string }>()
        expectTypeOf(query).toEqualTypeOf<{ take: number }>()
        return res.ok({ id: '123' })
      },
    })
  })

  it('enforces handler response body against the response type', () => {
    api({
      parser: { response: ZodResponse },
      // @ts-expect-error body does not match the response type { id: string }
      handler: () => res.ok({ id: 123 }),
    })

    api({
      parser: { response: ZodResponse },
      // @ts-expect-error missing required property id
      handler: () => res.ok({ wrong: true }),
    })
  })
})

describe('inference: zod v3', () => {
  it('infers request type from zod v3 schema', () => {
    const Z3Request = z3.object({ name: z3.string() })
    api({
      parser: { request: Z3Request },
      handler: ({ request }) => {
        expectTypeOf(request).toEqualTypeOf<{ name: string }>()
        return res.ok()
      },
    })
  })
})

describe('inference: yup', () => {
  it('infers request type from yup schema', () => {
    api({
      parser: { request: YupRequest },
      handler: ({ request }) => {
        expectTypeOf(request).toEqualTypeOf<{ name: string }>()
        return res.ok()
      },
    })
  })
})

describe('inference: authorizer', () => {
  it('infers authorizer type from createApi type argument', () => {
    const apiWithAuth = createApi<{ authorizer: CustomAuthorizer }>()

    apiWithAuth({
      handler: ({ authorizer }) => {
        // the authorizer type is intersected with the api-gateway default context,
        // so assert structurally rather than by exact equality
        expectTypeOf(authorizer.jwt.claims.tenantId).toEqualTypeOf<string>()
        return res.ok()
      },
    })
  })

  it('merges api-level types with handler-level inference', () => {
    const apiWithAuth = createApi<{ authorizer: CustomAuthorizer }>()

    apiWithAuth({
      parser: { request: ZodRequest },
      handler: ({ request, authorizer }) => {
        expectTypeOf(request).toEqualTypeOf<{ name: string; age: number }>()
        expectTypeOf(authorizer.jwt.claims.tenantId).toEqualTypeOf<string>()
        return res.ok()
      },
    })
  })
})

describe('inference: explicit escape hatch', () => {
  it('accepts explicit type arguments without a parser', () => {
    api<{ request: { name: string }; response: { ok: boolean } }>({
      handler: ({ request }) => {
        expectTypeOf(request).toEqualTypeOf<{ name: string }>()
        return res.ok({ ok: true })
      },
    })
  })

  it('ApiTypes is exported and nameable', () => {
    const types: ApiTypes = {}
    expectTypeOf(types.request).toEqualTypeOf<unknown>()
  })
})
