import { ApiResultV2, ApiTypes, FuncyApiOptions } from '../types'
import validator from './validator.mware'
import errorsMiddleware from './errors.mware'
import { createPipeline } from '@core/middleware/pipeline'
import { MiddyfiedHandler } from '@middy/core'
import { Context } from '@core/types'

// LEAN CORE: only small, universally-needed middlewares are statically imported here.
// Heavy optional middlewares (CORS, security headers, form data, compression,
// cloudwatch metrics) live in `defaultHttpPipeline` (@refactorthis/funcy/http-pipeline)
// and are only bundled for applications that explicitly import that module.

// middy middleware (lean core)
import httpEventNormalizerMiddleware from '@middy/http-event-normalizer'
import httpHeaderNormalizerMiddleware from '@middy/http-header-normalizer'
import httpJsonBodyParserMiddleware from '@middy/http-json-body-parser'
import httpUrlencodePathParametersParserMiddleware from '@middy/http-urlencode-path-parser'
import httpResponseSerializerMiddleware from '@middy/http-response-serializer'
import httpContentEncodingMiddleware from '@middy/http-content-encoding'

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
      // decompression must run before body parsing
      .use(httpContentEncodingMiddleware())
      .use(httpEventNormalizerMiddleware())
      .use(httpHeaderNormalizerMiddleware())
      .use(httpUrlencodePathParametersParserMiddleware())
      .use(httpJsonBodyParserMiddleware({ disableContentTypeError: true }))
      // registered early so its `after` hook runs last (onion model) and
      // serializes the fully-validated response body
      .use(
        httpResponseSerializerMiddleware({
          defaultContentType: 'application/json',
          serializers: [
            {
              regex: /^application\/json$/,
              serializer: ({ body }) => JSON.stringify(body),
            },
          ],
        }),
      )

    // user middleware (incl. defaultHttpPipeline) runs after core input handling,
    // before validation
    if (opts?.middleware) opts.middleware.forEach((m) => pipe.use(m))

    if (opts?.parser) {
      pipe.use(
        validator({
          parser: opts?.parser,
          logger,
          // server-side validation errors are logged with full details; the client
          // only sees them when explicitly debugging
          exposeDetails: debug,
        }),
      )
    }

    pipe.use(errorsMiddleware({ format: opts?.http?.errors ?? 'json' }))
  }, opts)
}
