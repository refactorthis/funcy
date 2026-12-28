import type { MiddlewareObj } from '@middy/core'
import type { Options as CorsOptions } from '@middy/http-cors'
import type { Options as SecurityOptions } from '@middy/http-security-headers'
import type { Options as EncodingOptions } from '@middy/http-content-encoding'
import type { Options as RequestContentOptions } from '@middy/http-content-negotiation'
import { CloudwatchMetricsOptions } from '@core/types'

// NOTE: these imports are intentional and load-bearing — this module exists so that
// heavy, optional HTTP middlewares are only bundled when the user imports THIS module.
// Do not move them into the core pipeline.

import httpCloudWatchMetricsMiddleware from '@middy/cloudwatch-metrics'
import httpContentNegotiationMiddleware from '@middy/http-content-negotiation'
import httpContentEncodingMiddleware from '@middy/http-content-encoding'
import httpCorsMiddleware from '@middy/http-cors'
import httpMultipartBodyParserMiddleware from '@middy/http-multipart-body-parser'
import httpSecurityHeadersMiddleware from '@middy/http-security-headers'
import httpUrlencodeBodyParserMiddleware from '@middy/http-urlencode-body-parser'

export interface HttpPipelineOptions {
  /**
   * CORS options.
   *
   * WARN: ensure you override 'origin', as middy defaults to '*'
   *
   * See https://middy.js.org/docs/middlewares/http-cors
   */
  cors?: CorsOptions

  /**
   * Security Headers. Presence enables the middleware.
   *
   * See https://middy.js.org/docs/middlewares/http-security-headers
   */
  security?: SecurityOptions | true

  /**
   * Request/response compression.
   *
   * See https://middy.js.org/docs/middlewares/http-content-encoding
   */
  encoding?: EncodingOptions

  /**
   * Content negotiation options for the request.
   *
   * See https://middy.js.org/docs/middlewares/http-content-negotiation
   */
  content?: {
    request?: RequestContentOptions
  }

  /**
   * CloudWatch Metrics. Presence enables the middleware and `context.metrics`.
   *
   * See https://middy.js.org/docs/middlewares/cloudwatch-metrics
   */
  cloudWatchMetrics?: CloudwatchMetricsOptions | true
}

/**
 * The funcy default HTTP pipeline: content negotiation, form data support,
 * compression, security headers, CORS and CloudWatch metrics.
 *
 * Import it explicitly (`import { defaultHttpPipeline } from '@refactorthis/funcy/http-pipeline'`)
 * and pass it as `middleware` — that way only applications that use these middlewares
 * bundle them. The lean default pipeline (JSON APIs) needs none of this.
 *
 * @example
 * ```typescript
 * import { api, res } from '@refactorthis/funcy'
 * import { defaultHttpPipeline } from '@refactorthis/funcy/http-pipeline'
 *
 * export const handler = api({
 *   middleware: defaultHttpPipeline({ cors: { origin: 'web.mydomain.com' } }),
 *   parser: { request: MyRequest },
 *   handler: async ({ request }) => res.ok(response),
 * })
 * ```
 */
export const defaultHttpPipeline = (opts: HttpPipelineOptions = {}): MiddlewareObj<any, any>[] => {
  const middleware: MiddlewareObj<any, any>[] = [
    // request shaping: content negotiation & extra body formats
    httpContentNegotiationMiddleware(opts.content?.request),
    httpMultipartBodyParserMiddleware({ disableContentTypeError: true }),
    httpUrlencodeBodyParserMiddleware({ disableContentTypeError: true }),
    httpContentEncodingMiddleware(opts.encoding),
  ]

  if (opts.security) {
    middleware.push(
      httpSecurityHeadersMiddleware(opts.security === true ? {} : (opts.security as any)),
    )
  }

  if (opts.cors) {
    middleware.push(httpCorsMiddleware(opts.cors))
  }

  if (opts.cloudWatchMetrics) {
    middleware.push(
      httpCloudWatchMetricsMiddleware(
        opts.cloudWatchMetrics === true ? {} : (opts.cloudWatchMetrics as any),
      ),
    )
  }

  return middleware
}
