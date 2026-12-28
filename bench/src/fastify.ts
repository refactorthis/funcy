import fastify from 'fastify'
import serverlessHttp from 'serverless-http'
import { CreateCustomerRequest, okResponse, badRequestResponse } from './task'

/** Fastify wrapped for lambda via serverless-http. */
const app = fastify({ logger: false })

app.post('/customers', async (request, reply) => {
  const parsed = CreateCustomerRequest.safeParse(request.body)
  if (!parsed.success) {
    reply.status(400).send({ message: 'Invalid Request' })
    return
  }
  const response = okResponse(parsed.data.age)
  reply.status(response.statusCode).send(JSON.parse(response.body))
})

let cached: ReturnType<typeof serverlessHttp> | undefined

export const handler = async (event: unknown, context: unknown) => {
  if (!cached) {
    await app.ready()
    cached = serverlessHttp(app.server)
  }
  return cached!(event as any, context as any)
}
