import { api, res } from '@refactorthis/funcy'
import { defaultHttpPipeline } from '@refactorthis/funcy/http-pipeline'
import { CreateCustomerRequest } from './task'

/** funcy with the full batteries-included HTTP pipeline (comparable to the old default). */
export const handler = api({
  middleware: defaultHttpPipeline(),
  parser: { request: CreateCustomerRequest },
  handler: ({ request }) => res.ok({ id: 'c-1', ok: true, age: request.age }),
})
