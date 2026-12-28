import { Options as CorsOptions } from '@middy/http-cors'
import { Options as SecurityOptions } from '@middy/http-security-headers'
import { Options as EncodingOptions } from '@middy/http-content-encoding'
import { Options as RequestContentOptions } from '@middy/http-content-negotiation'
import { Options as ResponseContentOptions } from '@middy/http-response-serializer'
import type { APIGatewayProxyStructuredResultV2 } from 'aws-lambda'
import { Context, FuncyOptions } from '@core'
// WORKAROUND: Found a strange behaviour where linking via alias will break implicit typing..
import { Schema } from '../../core/parsers'

//export type APIGatewayResult = APIGatewayProxyStructuredResultV2 | APIGatewayProxyResult

export type ApiResultV2<TBody> = Omit<APIGatewayProxyStructuredResultV2, 'body'> & {
  body?: TBody | undefined
}

/**
 * Named type arguments for api handlers.
 *
 * funcy's primary inference comes from the `parser` schemas, so you usually don't need
 * type arguments at all. When you want to pin types explicitly, use the options-object
 * form and name only what you care about:
 *
 * ```typescript
 * export const handler = api<{ request: MyRequest; authorizer: MyAuthorizer }>(opts)
 * ```
 *
 * Anything not covered by a schema or a type argument is `unknown` — add a parser schema
 * to type it. Api-level `authorizer`/`event` types (set via `createApi<TTypes>()`) are
 * intersected into every handler automatically.
 */
export interface ApiTypes {
  response?: unknown
  request?: unknown
  path?: unknown
  query?: unknown
  authorizer?: unknown
  event?: unknown
}

/**
 * The keys of `ApiTypes` that accept a parser schema.
 */
export type ParserKeys = 'request' | 'response' | 'path' | 'query'

/**
 * Parser schemas, as a homomorphic mapped type over `keyof TTypes`.
 *
 * The homomorphic form is required: it is what allows TypeScript to reverse-infer
 * `TTypes` (and therefore the handler's parameter types) from the schemas you provide.
 * Do not replace this with a plain interface of indexed accesses — plain indexed
 * access targets do not participate in inference.
 */
export type ApiParserSchemas<TTypes extends ApiTypes> = {
  [K in keyof TTypes & ParserKeys]?: Schema<TTypes[K]>
}

export type ApiHandlerFunc<TTypes extends ApiTypes> = ({
  request,
  query,
  path,
  event,
}: {
  request: TTypes['request']
  query: TTypes['query']
  path: TTypes['path']
  event: TTypes['event']
  authorizer: TTypes['authorizer']
  context: Context
}) => Promise<ApiResultV2<TTypes['response']>> | ApiResultV2<TTypes['response']>

/**
 * Configuration options for funcy api handlers
 */
export interface FuncyApiOptions<TTypes extends ApiTypes = ApiTypes>
  extends FuncyOptions<TTypes['event'], ApiResultV2<TTypes['response']>> {
  /**
   * The strongly-typed lambda function handler. This is where your code belongs.
   *
   * @example
   * ```typescript
   * // create
   * handler: async ({ request }) => {
   *   const response = Customers.create(request)
   *   return res.created(response)
   * }
   *
   * // list
   * handler: async ({ query, authorizer }) => {
   *   const { skip, take } = query
   *   const items = Customers.list(authorizer.jwt.claims.tenantId, skip, take)
   *   return res.ok({ items })
   * }
   * ```
   */
  handler: ApiHandlerFunc<TTypes>

  /**
   * API Parser configuration
   *
   * This has two aims.
   *  - infer the type of each input and output, so that they are strongly typed
   *  - validate the input and output at runtime
   *
   * @example
   * ```typescript
   * const CustomerRequest = z.object({ title: z.string(), description: z.string() })
   * const CustomerResponse = z.object({ id: z.string(), title: z.string(), description: z.string() })
   *
   * parser: {
   *   request: CustomerRequest,
   *   response: CustomerResponse,
   *   path: z.object({ id: z.string() }),
   * }
   * ```
   */
  parser?: ApiParserSchemas<TTypes> & ApiParserValidate

  /**
   * HTTP options
   */
  http?: {
    /**
     * Error response format.
     *
     *  - 'json' (default): `{ statusCode, message }`
     *  - 'problem': RFC 9457 Problem Details (`application/problem+json`)
     *
     * Server errors (5xx) never expose internals to the client in either mode;
     * set `monitoring.logLevel: 'debug'` to include validation details.
     */
    errors?: 'json' | 'problem'

    /**
     * CORS options
     *
     * WARN: ensure you override 'origin', as middy defaults to '*'
     *
     * See https://middy.js.org/docs/middlewares/http-cors
     */
    cors?: CorsOptions

    /**
     * Security Headers
     *
     * See https://middy.js.org/docs/middlewares/http-security-headers
     */
    security?: SecurityOptions

    /**
     * Encoding options
     *
     * See https://middy.js.org/docs/middlewares/http-content-encoding
     */
    encoding?: EncodingOptions

    /**
     * Content options
     */
    content?: {
      /**
       * Content header options for the request
       *
       * See https://middy.js.org/docs/middlewares/http-content-negotiation
       */
      request?: RequestContentOptions

      /**
       * Content response serializers for the response
       *
       * See https://middy.js.org/docs/middlewares/http-response-serializer
       */
      response?: ResponseContentOptions
    }
  }
}

/**
 * Response validation setting
 *
 *  - 'never' - do not perform response validation
 *  - 'warn' - log warning and proceed
 *  - 'error' - raise 500 error
 *
 * @default 'error'
 */
export interface ApiParserValidate {
  validateResponses?: 'never' | 'warn' | 'error'
}

/**
 * The parser shape consumed by the validator middleware (plain, non-inferring form).
 */
export interface ApiParser<TTypes extends ApiTypes> extends ApiParserValidate {
  request?: Schema<TTypes['request']>
  response?: Schema<TTypes['response']>
  path?: Schema<TTypes['path']>
  query?: Schema<TTypes['query']>
}
