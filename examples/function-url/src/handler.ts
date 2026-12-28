import { api, res } from '@refactorthis/funcy'
import { defaultHttpPipeline } from '@refactorthis/funcy/http-pipeline'
import { z } from 'zod'

const CreateCustomerRequest = z.object({
  name: z.string().min(1),
  age: z.number().int().min(0),
})

const CreateCustomerResponse = z.object({
  id: z.string(),
  name: z.string(),
  age: z.number(),
})

/**
 * A single lambda exposed via a Function URL (or API Gateway) — no framework,
 * no CDK required. Bundle this file (e.g. with esbuild), deploy, attach a
 * Function URL, and you have a typed, validated HTTP endpoint.
 *
 * This example opts into the batteries-included pipeline; without it, funcy's
 * lean default already handles JSON parsing, validation and error responses.
 */
export const handler = api({
  middleware: defaultHttpPipeline({
    cors: { origin: 'https://web.mydomain.com' },
    security: {},
  }),
  parser: {
    request: CreateCustomerRequest,
    response: CreateCustomerResponse,
  },
  handler: async ({ request }) => {
    // request is strongly typed and validated; the response body is
    // compile-time checked against CreateCustomerResponse
    return res.created({ id: 'c-1', ...request })
  },
})
