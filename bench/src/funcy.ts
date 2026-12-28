import { api, res } from '@refactorthis/funcy'
import { CreateCustomerRequest } from './task'

/** funcy: parsing, validation and the best-practice pipeline are declarative. */
export const handler = api({
  parser: { request: CreateCustomerRequest },
  handler: ({ request }) => res.ok({ id: 'c-1', ok: true, age: request.age }),
})
