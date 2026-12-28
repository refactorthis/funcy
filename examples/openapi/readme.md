# openapi

One set of zod schemas, three uses: runtime validation, compile-time types, and an
OpenAPI contract.

See [dtos.ts](./src/dtos.ts) (the handler) and [openapi.ts](./src/openapi.ts), which
generates an OpenAPI 3.1 document using zod v4's built-in `z.toJSONSchema()` — no
codegen, no extra dependencies, no drift between your runtime validation and your API
docs.

Since funcy validates responses against the `response` schema too, the generated
contract is not aspirational: your handler is compile-time checked against the very
schema published in the document.
