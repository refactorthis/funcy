import { z } from 'zod'
import type { APIGatewayProxyEventV2 } from 'aws-lambda'

/**
 * The one task every framework implements, so the comparison is like-for-like:
 * validate a JSON request body against a zod schema and return a typed response.
 * Invalid input must produce a 400.
 */
export const CreateCustomerRequest = z.object({
  name: z.string(),
  age: z.number(),
})

export type CreateCustomer = z.infer<typeof CreateCustomerRequest>

export const okResponse = (request: CreateCustomer) => ({
  statusCode: 200,
  body: JSON.stringify({ id: 'c-1', ...request }),
})

export const badRequestResponse = () => ({
  statusCode: 400,
  body: JSON.stringify({ message: 'Invalid Request' }),
})

export const postEvent = (body: unknown): APIGatewayProxyEventV2 => ({
  version: '2.0',
  routeKey: 'POST /customers',
  rawPath: '/customers',
  rawQueryString: '',
  headers: { 'content-type': 'application/json' },
  requestContext: {
    http: { method: 'POST', path: '/customers', protocol: 'HTTP/1.1' },
  } as any,
  isBase64Encoded: false,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
})

export const minimalContext = () =>
  ({
    callbackWaitsForEmptyEventLoop: false,
    functionName: 'bench',
    functionVersion: '$LATEST',
    memoryLimitInMB: '512',
    logGroupName: 'bench',
    logStreamName: 'bench',
    awsRequestId: 'bench-req',
    getRemainingTimeInMillis: () => 30000,
  }) as any
