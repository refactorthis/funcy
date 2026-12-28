import type { APIGatewayProxyEventV2 } from 'aws-lambda'
import { CreateCustomerRequest, okResponse, badRequestResponse } from './task'

/**
 * Baseline: a plain lambda handler with hand-written parsing and validation.
 * No libraries except zod for the schema.
 */
export const handler = async (event: APIGatewayProxyEventV2) => {
  let body: unknown
  try {
    body = JSON.parse(event.body ?? '')
  } catch {
    return badRequestResponse()
  }

  const parsed = CreateCustomerRequest.safeParse(body)
  if (!parsed.success) return badRequestResponse()

  return okResponse(parsed.data.age)
}
