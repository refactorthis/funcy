import { z } from 'zod'
import { CreateCustomerRequest, Customer, GetCustomerPath } from './dtos'

/**
 * Generates an OpenAPI 3.1 document from the SAME zod schemas that funcy uses
 * for runtime validation and type inference — one source of truth.
 *
 * zod v4 ships `z.toJSONSchema()`, so this needs no extra dependencies.
 */
const customerRef = z.toJSONSchema(Customer, { io: 'output' })

export const openApiDocument = {
  openapi: '3.1.0',
  info: { title: 'customers', version: '1.0.0' },
  components: {
    schemas: {
      Customer: customerRef,
    },
  },
  paths: {
    '/customers': {
      post: {
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: z.toJSONSchema(CreateCustomerRequest, { io: 'input' }),
            },
          },
        },
        responses: {
          201: {
            description: 'Created',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Customer' },
              },
            },
          },
        },
      },
    },
    '/customers/{id}': {
      parameters: [
        {
          name: 'id',
          in: 'path',
          required: true,
          schema: z.toJSONSchema(GetCustomerPath).properties?.id,
        },
      ],
    },
  },
} as const
