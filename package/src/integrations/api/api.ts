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
  http: {
    content: {
      request: {
        availableMediaTypes: ['application/json'],
      },
      response: {
        serializers: [
          {
            regex: /^application\/json$/,
            serializer: ({ body }) => JSON.stringify(body),
          },
        ],
        defaultContentType: 'application/json',
      },
    },
  },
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
    const userHandler = opts.handler
    const merged: FuncyApiOptions<TTypes> = deepMerge({}, apiOpts, opts)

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
