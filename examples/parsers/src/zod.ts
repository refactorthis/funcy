import { api, res } from '@refactorthis/funcy'
import z from 'zod'

export const GetTodoPath = z.object({
  id: z.string(),
})

export const ListQuery = z.object({
  skip: z.number().optional(),
  take: z.number().optional(),
})

export const CreateTodoRequest = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  due: z.coerce.date(),
})

export const TodoResponse = z.object({
  id: z.string(),
  title: z.string(),
})

export const ListTodoResponse = z.object({
  items: z.array(TodoResponse),
  skip: z.number(),
  take: z.number(),
})

export const create = api({
  parser: {
    request: CreateTodoRequest,
  },
  handler: async ({ request }) => res.created(request),
})

export const get = api({
  parser: {
    path: GetTodoPath,
    response: TodoResponse,
  },
  // response bodies are compile-time checked against the response schema
  handler: async ({ path }) => res.ok({ id: path.id, title: 'todo' }),
})

export const list = api({
  parser: {
    query: ListQuery,
    response: ListTodoResponse,
  },
  handler: async ({ query }) =>
    res.ok({
      items: [{ id: '1', title: 'todo' }],
      ...query,
      skip: query.skip ?? 0,
      take: query.take ?? 10,
    }),
})

export const remove = api({
  parser: {
    path: GetTodoPath,
  },
  handler: async ({ path }) => res.ok(path),
})
