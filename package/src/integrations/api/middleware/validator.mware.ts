import { MiddlewareObj, Request } from '@middy/core'
import { createError } from '@middy/util'
import { APIGatewayProxyEventV2, Context } from 'aws-lambda'
import { Logger } from '@core'
import { ApiParser, ApiTypes } from '../types'

const defaults = {
  logger: console,
}

/**
 * Normalizes validation error details across schema libraries:
 *  - zod v3 exposes issues on `error.errors`, zod v4 on `error.issues`
 *  - yup exposes string messages on `error.errors`
 *
 * The originating source ('body' | 'path' | 'querystring' | 'response') is prepended
 * to object issue paths, since zod no longer propagates a `path` option (v4).
 */
const detailize = (source: string, error: any): any => {
  const issues = error?.errors ?? error?.issues
  if (!Array.isArray(issues)) return error?.message ?? String(error)
  return issues.map((issue: any) =>
    issue && typeof issue === 'object' && Array.isArray(issue.path) ?
      { ...issue, path: [source, ...issue.path] }
    : issue,
  )
}

/**
 * This parser uses duck types and known signatures to find the appropriate validation
 * function and call it. Thus, does not need to have validation deps.
 */
export default <TTypes extends ApiTypes>(opts?: {
  parser?: ApiParser<TTypes>
  logger?: Logger
}): Required<Pick<MiddlewareObj<APIGatewayProxyEventV2, any>, 'before' | 'after'>> => {
  const { parser, logger } = { ...defaults, ...opts }

  return {
    before: async (req) => {
      if (!parser) return

      const checks: Array<[any, any, string]> = [
        [parser.request, req.event.body, 'body'],
        [parser.path, req.event.pathParameters, 'path'],
        [parser.query, req.event.queryStringParameters, 'querystring'],
      ]

      try {
        for (const [schema, value, source] of checks) {
          if (!schema) continue
          try {
            await validate(schema, value)
          } catch (error: any) {
            error.source = source
            throw error
          }
        }
      } catch (error: any) {
        throw createError(
          400,
          JSON.stringify({
            message: 'Invalid Request',
            details: detailize(error.source, error),
          }),
          {
            cause: error,
          },
        )
      }
    },
    after: async (
      request: Request<APIGatewayProxyEventV2, any, Error, Context, Record<string, unknown>>,
    ) => {
      if (!parser?.response || parser.validateResponses === 'never') return

      try {
        await validate(parser.response, request.response.body)
      } catch (error: any) {
        if (parser.validateResponses === 'warn') {
          logger.warn(new Error('WARN: Response object failed validation', { cause: error }))
          return
        }

        if (parser.validateResponses === 'error') {
          throw createError(
            500,
            JSON.stringify({
              message: 'Response object failed validation',
              details: detailize('response', error),
            }),
            {
              cause: error,
              expose: true, // TODO do we want to expose these details?
            },
          )
        }

        throw error
      }
    },
  }
}

const validate = async (schema: any, value: any) => {
  if (!schema) return

  // zod (v3 & v4)
  if (typeof schema.parseAsync === 'function') {
    return await schema.parseAsync(value)
  }

  // yup
  if (typeof schema.validate === 'function') {
    return await schema.validate(value)
  }

  throw new Error(`Unable to find validator function for schema ${schema}`)
}
