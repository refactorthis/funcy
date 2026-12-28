import { describe, expect, it, vi } from 'vitest'
import type { APIGatewayProxyEventV2 } from 'aws-lambda'
import { z } from 'zod'
import { api, res } from '@api'
import * as events from '../../mocks/api-proxy-events'
import { ctx } from '../../mocks/lambda-context'

const ValidationRequest = z.object({ name: z.string() })

const invalidBodyEvent = (): APIGatewayProxyEventV2 => ({
  ...events.payloadV2,
  body: JSON.stringify({ wrong: true }),
})

describe('errors: json format (default)', () => {
  it('returns the validation error body for client errors', async () => {
    const fn = api({
      parser: { request: ValidationRequest },
      handler: () => res.ok(),
    })

    const response = await fn(invalidBodyEvent(), ctx())
    expect(response.statusCode).toBe(400)
    expect(response.headers?.['Content-Type']).toBe('application/json')
    expect(JSON.parse(response.body as unknown as string)).toMatchObject({
      message: 'Invalid Request',
      details: expect.any(Array),
    })
  })

  it('returns a generic 500 without internals for unexpected errors', async () => {
    const fn = api({
      handler: () => {
        throw new TypeError('secret internal detail')
      },
    })

    const response = await fn({ ...events.payloadV2 }, ctx())
    expect(response.statusCode).toBe(500)
    expect(response.body).toBeUndefined()
  })
})

describe('errors: problem format (RFC 9457)', () => {
  it('returns problem+json for client errors with detail and details', async () => {
    const fn = api({
      http: { errors: 'problem' },
      parser: { request: ValidationRequest },
      handler: () => res.ok(),
    })

    const response = await fn(invalidBodyEvent(), ctx())
    expect(response.statusCode).toBe(400)
    expect(response.headers?.['Content-Type']).toBe('application/problem+json')

    const problem = JSON.parse(response.body as unknown as string)
    expect(problem).toMatchObject({
      type: 'about:blank',
      title: 'Bad Request',
      status: 400,
      detail: 'Invalid Request',
      details: expect.any(Array),
    })
  })

  it('omits detail and details for server errors', async () => {
    const fn = api({
      http: { errors: 'problem' },
      handler: () => {
        throw new TypeError('secret internal detail')
      },
    })

    const response = await fn({ ...events.payloadV2 }, ctx())
    expect(response.statusCode).toBe(500)
    expect(response.headers?.['Content-Type']).toBe('application/problem+json')

    const problem = JSON.parse(response.body as unknown as string)
    expect(problem.status).toBe(500)
    expect(problem.title).toBe('Internal Server Error')
    expect(problem.detail).toBeUndefined()
    expect(JSON.stringify(problem)).not.toContain('secret internal detail')
  })

  it('includes detail when the error is explicitly exposed', async () => {
    const fn = api({
      http: { errors: 'problem' },
      handler: () => {
        const error = Object.assign(new Error('known condition'), { statusCode: 418 })
        throw error
      },
    })

    const response = await fn({ ...events.payloadV2 }, ctx())
    expect(response.statusCode).toBe(418)

    const problem = JSON.parse(response.body as unknown as string)
    expect(problem.status).toBe(418)
    expect(problem.detail).toBe('known condition')
  })
})

describe('errors: onError hook', () => {
  it('calls the hook with the raw error before the response is built', async () => {
    const onError = vi.fn()
    const fn = api({
      function: { onError },
      handler: () => {
        throw new Error('boom')
      },
    })

    const response = await fn({ ...events.payloadV2 }, ctx())
    expect(response.statusCode).toBe(500)
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'boom' }))
  })
})
