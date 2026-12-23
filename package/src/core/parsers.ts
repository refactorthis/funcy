/**
 * Schema parsing / validation types
 * We use duck typing here, so that we don't need to pull in the package deps.
 */

/**
 * zod v3 shape — input/output live directly on the schema.
 */
export type Zod3SchemaLike<TInput> = {
  _input: TInput
  parseAsync(...args: any[]): any
}

/**
 * zod v4 shape — input/output moved under `_zod`.
 */
export type Zod4SchemaLike<TInput> = {
  _zod: { input: TInput }
  parseAsync(...args: any[]): any
}

export type YupSchemaLike<TInput> = {
  validate(value: unknown, options?: any): Promise<TInput>
}

export type Schema<T> = Zod3SchemaLike<T> | Zod4SchemaLike<T> | YupSchemaLike<T>
