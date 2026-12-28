import { ApiResultV2, ApiTypes, FuncyApiOptions } from '../types'
import validator from './validator.mware'
import { createPipeline } from '@core/middleware/pipeline'
import { MiddyfiedHandler } from '@middy/core'
import { Context } from '@core/types'

// middy middleware
import httpContentNegotiationMiddleware from '@middy/http-content-negotiation'
import httpContentEncodingMiddleware from '@middy/http-content-encoding'
import httpCorsMiddleware from '@middy/http-cors'
import httpEventNormalizerMiddleware from '@middy/http-event-normalizer'
import httpHeaderNormalizerMiddleware from '@middy/http-header-normalizer'
import httpJsonBodyParserMiddleware from '@middy/http-json-body-parser'
import httpMultipartBodyParserMiddleware from '@middy/http-multipart-body-parser'
import httpUrlencodeBodyParserMiddleware from '@middy/http-urlencode-body-parser'
import httpResponseSerializerMiddleware from '@middy/http-response-serializer'
import httpSecurityHeadersMiddleware from '@middy/http-security-headers'
import httpUrlencodePathParametersParserMiddleware from '@middy/http-urlencode-path-parser'
import errorsMiddleware from './errors.mware'

export default <TTypes extends ApiTypes>(
  opts: FuncyApiOptions<TTypes>,
): MiddyfiedHandler<any, ApiResultV2<TTypes['response']>, Error, Context> => {
  const logger = opts.monitoring?.logger ?? console
  const debug = opts.monitoring?.logLevel === 'debug'

  // api integration defaults: return 408 early (with a warn) when the lambda
  // is about to time out, unless the user supplies their own response factory
  if (!opts.function?.timeoutResponse) {
    opts = {
      ...opts,
      function: {
        ...opts.function,
        timeoutResponse: () => {
          logger.warn('[Funcy] Lambda is about to time out; returning 408')
          return { statusCode: 408 }
        },
      },
    }
  }

  return createPipeline((pipe) => {
    pipe
      .use(httpEventNormalizerMiddleware())
      .use(httpHeaderNormalizerMiddleware())
      .use(httpUrlencodePathParametersParserMiddleware())
      .use(httpContentNegotiationMiddleware(opts?.http?.content?.request))
      .use(httpJsonBodyParserMiddleware({ disableContentTypeError: true }))
      .use(httpMultipartBodyParserMiddleware({ disableContentTypeError: true }))
      .use(httpUrlencodeBodyParserMiddleware({ disableContentTypeError: true }))
      .use(httpContentEncodingMiddleware(opts?.http?.encoding))
      .use(httpResponseSerializerMiddleware(opts?.http?.content?.response))

    if (opts?.http?.security) pipe.use(httpSecurityHeadersMiddleware(opts?.http?.security))
    if (opts?.http?.cors) pipe.use(httpCorsMiddleware(opts?.http?.cors))
    if (opts?.parser)
      pipe.use(
        validator({
          parser: opts?.parser,
          logger,
          // server-side validation errors are logged with full details; the client
          // only sees them when explicitly debugging
          exposeDetails: debug,
        }),
      )
    if (opts?.function?.middleware) opts?.function?.middleware.forEach((p) => pipe.use(p))

    pipe.use(errorsMiddleware({ format: opts?.http?.errors ?? 'json' }))
  }, opts)
}
