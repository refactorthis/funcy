import type { APIGatewayProxyEventV2 } from 'aws-lambda'
import pipeline from './middleware/api.pipeline'
import { ApiTypes, FuncyApiOptions } from './types'
import { deepMerge } from '@core/merge'
import { baseOptions } from '@core/defaults'

const defaults: Omit<FuncyApiOptions, 'handler'> = {
  ...baseOptions,
  parser: {
    validateResponses: 'error',
  },
}

/**
 * Migration guards: fail loudly with instructions instead of silently ignoring
 * configuration that moved (or can no longer be honored) in the lean-pipeline design.
 */
const assertNoDeprecatedOptions = (opts: any) => {
  if (opts?.function?.middleware !== undefined) {
    throw new Error(
      '[funcy] `function.middleware` moved to the top level: use `middleware: [...]` ' +
        "(or `defaultHttpPipeline` from '@refactorthis/funcy/http-pipeline').",
    )
  }
  if (opts?.http !== undefined) {
    const kept = Object.keys(opts.http)
    if (kept.some((k) => k !== 'errors')) {
      throw new Error(
        '[funcy] http cors/security/encoding/content options moved: import ' +
          "{ defaultHttpPipeline } from '@refactorthis/funcy/http-pipeline' and pass it " +
          'as `middleware`. Only `http.errors` remains on the api options.',
      )
    }
  }
  if (opts?.monitoring?.cloudWatchMetrics !== undefined) {
    throw new Error(
      '[funcy] `monitoring.cloudWatchMetrics` moved: enable it on ' +
        '`defaultHttpPipeline({ cloudWatchMetrics: ... })` or pass ' +
        '@middy/cloudwatch-metrics directly via `middleware`.',
    )
  }
}

/**
 * Builds an api handler with specified types and options
 *
 * @example
 * const api = createApi<{ authorizer: MyCustomAuthorizer }>({
 *   http: {
 *     cors: {
 *       allow: ["*"]
 *     }
 *   }
 * })
 *
 * export const handler = api({ parser: { request: MyRequest }, handler: async ({ request }) => {} })
 *
 * @param TApiTypes named api-level type arguments, e.g. `{ authorizer: X }`. The
 *        `authorizer` and `event` types are intersected into every handler.
 * @param opts default options for all handlers
 * @returns The api handler wrapper function
 */
export const createApi = <TApiTypes extends ApiTypes = ApiTypes>(
  apiOpts?: Omit<FuncyApiOptions<TApiTypes>, 'handler'>,
) => {
  assertNoDeprecatedOptions(apiOpts)
  apiOpts = deepMerge({}, defaults, apiOpts)

  /**
   * funcy api handler
   *
   * @example
   * ```typescript
   * export const handler = api({
   *   parser: { request: MyRequest, response: MyResponse },
   *   handler: async ({ request }) => res.ok(await Customers.create(request)),
   * })
   * ```
   *
   * @param THandlerTypes named type arguments — usually inferred from the parser schemas;
   *        only needed as an explicit escape hatch, e.g. `api<{ request: X }>({...})`.
   * @param opts funcy options
   * @returns wrapped handler
   */
  const handler = <THandlerTypes extends ApiTypes>(
    opts: FuncyApiOptions<THandlerTypes & Pick<TApiTypes, 'authorizer' | 'event'>>,
  ) => {
    type TTypes = THandlerTypes & Pick<TApiTypes, 'authorizer' | 'event'>
    assertNoDeprecatedOptions(opts)
    const userHandler = opts.handler
    const merged: FuncyApiOptions<TTypes> = deepMerge({}, apiOpts, opts)
    assertNoDeprecatedOptions(merged)

    return pipeline<TTypes>(merged).handler((ev, context) => {
      const event = ev as APIGatewayProxyEventV2
      return userHandler({
        request: event.body as TTypes['request'],
        query: event.queryStringParameters as TTypes['query'],
        path: event.pathParameters as TTypes['path'],
        event: event as TTypes['event'],
        authorizer: (event.requestContext as any)?.authorizer as TTypes['authorizer'],
        context,
      })
    })
  }

  handler.defaultOptions = apiOpts
  return handler
}

// default
export const api = createApi()
