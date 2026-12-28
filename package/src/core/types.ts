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
 * Funcy common options
 */
export interface FuncyOptions<TEvent = any, TResult = any> {
  /**
   * Logging, Profiling & Metrics options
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

    /**
     * Options for Cloudwatch Metrics. This will enable context.metrics in your handler.
     *
     * See https://middy.js.org/docs/middlewares/cloudwatch-metrics
     * @example
     * ```typescript
     * cloudwatchMetrics: {
     *   namespace: 'my-application-namespace'
     * }
     * ```
     * @default false
     */
    cloudWatchMetrics?: CloudwatchMetricsOptions | false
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
     * Custom extensions to the middy pipeline.
     *
     * funcy already handles best practice middleware by default.
     * This property allows you to add your own custom middy.js middleware
     * to the pipeline.
     *
     * See https://middy.js.org/ for more information
     */
    middleware?: middy.MiddlewareObj<TEvent, TResult>[]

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
}

interface WarmupOptions {
  isWarmingUp?: (event: any) => boolean
  onWarmup?: (event: any) => void
}

interface CloudwatchMetricsOptions {
  namespace?: string
  dimensions?: Array<Record<string, string>>
}
