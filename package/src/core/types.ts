import middy from '@middy/core'
import { Context as LambdaContext } from 'aws-lambda'
import { MetricsLogger } from '@middy/cloudwatch-metrics'

export type Context = LambdaContext & {
  metrics?: MetricsLogger
}

export interface Logger {
  debug: (message: any) => void
  info: (message: any) => void
  warn: (message: any) => void
  error: (message: any) => void
}

/**
 * Funcy common options — shared by every integration (`api()`, `func()`).
 *
 * Three flat concerns:
 *  - `monitoring` — observability
 *  - `function`   — lambda runtime concerns (warmup, onError, timeouts)
 *  - `middleware` — pipeline composition (runs after funcy's core, before validation)
 */
export interface FuncyOptions<TEvent = any, TResult = any> {
  /**
   * Logging & profiling options
   */
  monitoring?: {
    /**
     * Logger to use
     *
     * @default console
     */
    logger?: Logger

    /**
     * The log level.
     * 'debug' will log all events and responses.
     *
     * @default 'info'
     */
    logLevel?: 'debug' | 'info' | 'warn' | 'error'

    /**
     * If true, will enable memory and stopwatch profiling of the pipeline.
     *
     * @default false
     */
    enableProfiling?: boolean
  }

  /**
   * Settings for the lambda function
   */
  function?: {
    /**
     * Settings for enabling a no-op warmup function for this lambda.
     *
     * See https://middy.js.org/docs/middlewares/warmup
     * @deprecated use provisioned concurrency instead
     */
    warmup?: WarmupOptions

    /**
     * Error handler hook.
     *
     * Called with the raw error before any error response is built or logged —
     * useful for reporting to an external service (e.g. Sentry).
     *
     * @example
     * ```typescript
     * function: {
     *   onError: (error) => Sentry.captureException(error)
     * }
     * ```
     */
    onError?: (error: any) => void

    /**
     * Early response factory for lambda timeouts.
     *
     * When set, middy's `timeoutEarlyResponse` is enabled and this factory builds the
     * response returned when the function is about to time out. The api integration
     * defaults to returning HTTP 408 (with a warn log); non-http integrations default
     * to none (the runtime handles the timeout).
     */
    timeoutResponse?: () => unknown
  }

  /**
   * Custom middleware added to the pipeline.
   *
   * Middleware runs after funcy's core middlewares (parsing, serialization) and
   * before funcy's validation and error handling.
   *
   * For a batteries-included HTTP pipeline (CORS, security headers, form data
   * support, compression, metrics), import `defaultHttpPipeline` from
   * `@refactorthis/funcy/http-pipeline`.
   *
   * See https://middy.js.org/ for more information
   */
  middleware?: middy.MiddlewareObj<TEvent, TResult>[]
}

interface WarmupOptions {
  isWarmingUp?: (event: any) => boolean
  onWarmup?: (event: any) => void
}

/**
 * Options for @middy/cloudwatch-metrics, used by `defaultHttpPipeline`.
 */
export interface CloudwatchMetricsOptions {
  namespace?: string
  dimensions?: Array<Record<string, string>>
}
