import { describe, it, expect, vi } from 'vitest'
import { createApi, res } from '@api'
import * as events from '../../mocks/api-proxy-events'
import { ctx } from '../../mocks/lambda-context'
import z from 'zod'
import { APIGatewayProxyEventV2 } from 'aws-lambda'

// TODO fix typescript warnings here (need to fix ApiResult to handle error schema)

const api = createApi()

describe('validation::request', () => {
  const fn = api({
    parser: {
      request: z.object({
        id: z.number(),
        name: z.string(),
      }),
    },
    handler: () => res.ok(),
  })

  it("should fail if doesn't pass validation", async () => {
    const event: APIGatewayProxyEventV2 = {
      ...events.payloadV2,
      body: JSON.stringify({
        id: 1,
      }),
    }

    const response = await fn(event, ctx())
    expect(response.statusCode).toBe(400)
    expect(JSON.parse(response.body as unknown as string)).toMatchObject({
      message: 'Invalid Request',
      details: [
        { path: ['body', 'name'], message: 'Invalid input: expected string, received undefined' },
      ],
    })
  })

  it('should succeed if passes validation', async () => {
    const event: APIGatewayProxyEventV2 = {
      ...events.payloadV2,
      body: JSON.stringify({
        id: 1,
        name: 'Test',
      }),
    }

    const response = await fn(event, ctx())
    expect(response.statusCode).toBe(200)
  })
})

describe('validation::path', () => {
  const fn = api({
    parser: {
      path: z.object({
        id: z.string(),
      }),
    },
    handler: () => res.ok(),
  })

  it("should fail if doesn't pass validation", async () => {
    const event: APIGatewayProxyEventV2 = {
      ...events.payloadV2,
      body: JSON.stringify({
        id: 1,
      }),
    }

    const response = await fn(event, ctx())
    expect(response.statusCode).toBe(400)
    expect(JSON.parse(response.body as unknown as string)).toMatchObject({
      message: 'Invalid Request',
      details: [
        { path: ['path', 'id'], message: 'Invalid input: expected string, received undefined' },
      ],
    })
  })

  it('should succeed if passes validation', async () => {
    const event: APIGatewayProxyEventV2 = {
      ...events.payloadV2,
      body: JSON.stringify({
        id: 1,
        name: 'Test',
      }),
      pathParameters: {
        id: '1',
      },
    }

    const response = await fn(event, ctx())
    expect(response.statusCode).toBe(200)
  })
})

describe('validation::querystring', () => {
  const fn = api({
    parser: {
      query: z.object({
        startDate: z.coerce.date(),
        endDate: z.coerce.date(),
      }),
    },
    handler: () => res.ok(),
  })

  it("should fail if doesn't pass validation", async () => {
    const event: APIGatewayProxyEventV2 = {
      ...events.payloadV2,
      body: JSON.stringify({
        id: 1,
      }),
      queryStringParameters: {
        startDate: '2021-01-01',
      },
    }

    const response = await fn(event, ctx())
    expect(response.statusCode).toBe(400)
    expect(JSON.parse(response.body as unknown as string)).toMatchObject({
      message: 'Invalid Request',
      details: [
        {
          path: ['querystring', 'endDate'],
          message: 'Invalid input: expected date, received Date',
        },
      ],
    })
  })

  it('should succeed if passes validation', async () => {
    const event: APIGatewayProxyEventV2 = {
      ...events.payloadV2,
      body: JSON.stringify({
        id: 1,
        name: 'Test',
      }),
      queryStringParameters: {
        startDate: '2021-01-01',
        endDate: '2021-01-02',
      },
    }

    const response = await fn(event, ctx())
    expect(response.statusCode).toBe(200)
  })
})

describe('validation::response', () => {
  const fn = api({
    parser: {
      request: z.object({
        id: z.number(),
      }),
      response: z.object({
        id: z.string(),
        title: z.string(),
        due: z.date(),
      }),
    },
    handler: ({ request }) => {
      const response =
        request.id === 1 ?
          {
            id: '1',
            title: 'todo',
            due: new Date(),
          }
        : ({} as any) // deliberately invalid: exercised at runtime by the 500 test
      return res.ok(response)
    },
  })

  it("should fail with 500 if doesn't pass response validation", async () => {
    const event: APIGatewayProxyEventV2 = {
      ...events.payloadV2,
      body: JSON.stringify({
        id: 22,
      }),
    }

    const response = await fn(event, ctx())
    expect(response.statusCode).toBe(500)
    // server errors do not leak validation details by default
    expect(response.body).toBeUndefined()
  })

  it('should expose validation details on 500 only in debug mode', async () => {
    const debugFn = api({
      monitoring: { logLevel: 'debug' },
      parser: {
        request: z.object({ id: z.number() }),
        response: z.object({
          id: z.string(),
          title: z.string(),
          due: z.date(),
        }),
      },
      handler: () => res.ok({ id: '1', title: 'todo', nope: true } as any),
    })

    const event: APIGatewayProxyEventV2 = {
      ...events.payloadV2,
      body: JSON.stringify({
        id: 1,
      }),
    }

    const response = await debugFn(event, ctx())
    expect(response.statusCode).toBe(500)
    expect(JSON.parse(response.body as unknown as string)).toMatchObject({
      message: 'Response object failed validation',
      details: expect.any(Array),
    })
  })

  it('should succeed if passes validation', async () => {
    const event: APIGatewayProxyEventV2 = {
      ...events.payloadV2,
      body: JSON.stringify({
        id: 1,
        name: 'Test',
      }),
    }

    const response = await fn(event, ctx())
    expect(response.statusCode).toBe(200)
  })

  it('should warn only if validateResponses is set to warn', async () => {
    const logSpy = vi.spyOn(console, 'warn')

    const fn = api({
      monitoring: {
        logger: console,
      },
      parser: {
        response: z.object({
          id: z.string(),
          title: z.string(),
          due: z.date(),
        }),
        request: z.object({ id: z.number() }),
        validateResponses: 'warn',
      },
      handler: ({ request }) => {
        const response =
          request.id === 1 ?
            {
              id: '1',
              title: 'todo',
              due: new Date(),
            }
          : ({} as any)
        return res.ok(response)
      },
    })

    const event: APIGatewayProxyEventV2 = {
      ...events.payloadV2,
      body: JSON.stringify({
        id: 22,
      }),
    }

    const response = await fn(event, ctx())
    expect(logSpy).toHaveBeenCalled()
    expect(response.statusCode).toBe(200)
  })

  it('should not validate if validateResponses is set to never', async () => {
    const fn = api({
      parser: {
        response: z.object({
          id: z.string(),
          title: z.string(),
          due: z.date(),
        }),
        request: z.object({ id: z.number() }),
        validateResponses: 'never',
      },
      handler: ({ request }) => {
        const response =
          request.id === 1 ?
            {
              id: '1',
              title: 'todo',
              due: new Date(),
            }
          : ({} as any)
        return res.ok(response)
      },
    })

    const event: APIGatewayProxyEventV2 = {
      ...events.payloadV2,
      body: JSON.stringify({
        id: 22,
      }),
    }

    const response = await fn(event, ctx())
    expect(response.statusCode).toBe(200)
  })
})
