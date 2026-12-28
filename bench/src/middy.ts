import middy from '@middy/core'
import httpEventNormalizerMiddleware from '@middy/http-event-normalizer'
import httpHeaderNormalizerMiddleware from '@middy/http-header-normalizer'
import httpUrlencodePathParametersParserMiddleware from '@middy/http-urlencode-path-parser'
import httpContentNegotiationMiddleware from '@middy/http-content-negotiation'
import httpJsonBodyParserMiddleware from '@middy/http-json-body-parser'
import httpMultipartBodyParserMiddleware from '@middy/http-multipart-body-parser'
import httpUrlencodeBodyParserMiddleware from '@middy/http-urlencode-body-parser'
import httpContentEncodingMiddleware from '@middy/http-content-encoding'
import httpResponseSerializerMiddleware from '@middy/http-response-serializer'
import warmupMiddleware from '@middy/warmup'
import errorLoggerMiddleware from '@middy/error-logger'
import type { APIGatewayProxyEventV2 } from 'aws-lambda'
import { CreateCustomerRequest, okResponse, badRequestResponse } from './task'

/**
 * Raw middy: the exact middleware set funcy's default pipeline enables,
 * with validation hand-written in the handler.
 */
export const handler = middy()
  .use(warmupMiddleware(undefined))
  .use(httpEventNormalizerMiddleware())
  .use(httpHeaderNormalizerMiddleware())
  .use(httpUrlencodePathParametersParserMiddleware())
  .use(httpContentNegotiationMiddleware({ availableMediaTypes: ['application/json'] }))
  .use(httpJsonBodyParserMiddleware({ disableContentTypeError: true }))
  .use(httpMultipartBodyParserMiddleware({ disableContentTypeError: true }))
  .use(httpUrlencodeBodyParserMiddleware({ disableContentTypeError: true }))
  .use(httpContentEncodingMiddleware(undefined))
  .use(
    httpResponseSerializerMiddleware({
      defaultContentType: 'application/json',
      serializers: [
        { regex: /^application\/json$/, serializer: ({ body }) => JSON.stringify(body) },
      ],
    }),
  )
  .use(errorLoggerMiddleware({ logger: () => {} }))
  .handler(async (event: APIGatewayProxyEventV2) => {
    const parsed = CreateCustomerRequest.safeParse(event.body)
    if (!parsed.success) return badRequestResponse()

    return okResponse(parsed.data)
  })
