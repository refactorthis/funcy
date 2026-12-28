import { api, res } from '@refactorthis/funcy'
import { z } from 'zod'

/**
 * The same schemas do double duty: funcy uses them for runtime validation and
 * type inference; the openapi example (see openapi.ts) turns them into a
 * contract with zod v4's built-in `z.toJSONSchema()`. No codegen, no duplicate
 * definitions.
 */
export const CreateCustomerRequest = z.object({
  name: z.string().min(1),
  age: z.number().int().min(0),
})

export const Customer = z.object({
  id: z.string(),
  name: z.string(),
  age: z.number(),
})

export const GetCustomerPath = z.object({ id: z.string() })

export const handler = api({
  parser: {
    request: CreateCustomerRequest,
    response: Customer,
  },
  handler: async ({ request }) => res.created({ id: 'c-1', ...request }),
})
