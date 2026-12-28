import { Hono } from 'hono'
import { handle } from '@hono/aws-lambda'
import { zValidator } from '@hono/zod-validator'
import { CreateCustomerRequest } from './task'

/** Hono with its aws-lambda adapter and zod validator middleware. */
const app = new Hono()

app.post('/customers', zValidator('json', CreateCustomerRequest), (c) =>
  c.json({ id: 'c-1', ...c.req.valid('json') }),
)

export const handler = handle(app)
