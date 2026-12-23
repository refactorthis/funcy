/**
 * Minimal deep merge used to build funcy option objects.
 *
 * Semantics (deliberately simpler than lodash.merge):
 *  - plain objects are merged recursively
 *  - arrays, class instances, functions and primitives are replaced by reference
 *  - `undefined` values in a source never overwrite an existing value
 *
 * Replacing (rather than index-merging) arrays matters for options such as
 * `http.content.response.serializers` or `function.middleware`, where merging by
 * index would silently mix user values with defaults.
 */
const isPlainObject = (value: unknown): value is Record<PropertyKey, unknown> => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

export const deepMerge = <T = Record<PropertyKey, unknown>>(...sources: unknown[]): T => {
  const result: Record<PropertyKey, unknown> = {}

  for (const source of sources) {
    if (!isPlainObject(source)) continue
    for (const [key, value] of Object.entries(source)) {
      if (value === undefined) continue
      const existing = result[key]
      result[key] =
        isPlainObject(value) && isPlainObject(existing) ? deepMerge(existing, value) : value
    }
  }

  return result as T
}
