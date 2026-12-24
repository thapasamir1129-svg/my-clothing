import { ApiError } from '../utils/ApiError.js'

// validate({ body, query, params }) checks each part with a Zod schema.
// Controllers read the cleaned values from req.valid, so unknown fields never reach the database.
export const validate = (schemas) => (req, res, next) => {
  const valid = {}
  const fields = {}
  for (const [part, schema] of Object.entries(schemas)) {
    const result = schema.safeParse(req[part] ?? {})
    if (result.success) valid[part] = result.data
    else for (const issue of result.error.issues) fields[issue.path.join('.') || part] ??= issue.message
  }
  if (Object.keys(fields).length) return next(new ApiError(422, 'VALIDATION', 'Check the highlighted fields.', fields))
  req.valid = valid
  next()
}
