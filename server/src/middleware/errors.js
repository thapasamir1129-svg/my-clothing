import { ApiError } from '../utils/ApiError.js'

export const notFound = (req, res, next) => next(new ApiError(404, 'NOT_FOUND', 'That address does not exist.'))

// Turns known library errors into an ApiError. Anything unknown stays private.
export function toApiError(err) {
  if (err instanceof ApiError) return err
  if (err.type === 'entity.parse.failed') return new ApiError(400, 'BAD_JSON', 'The request is not valid JSON.')
  if (err.type === 'entity.too.large') return new ApiError(413, 'TOO_LARGE', 'The request is too large.')
  if (err.name === 'ValidationError' && err.errors) {
    const fields = Object.fromEntries(Object.entries(err.errors).map(([name, e]) => [name, e.name === 'CastError' ? 'This value is not valid.' : e.message]))
    return new ApiError(422, 'VALIDATION', 'Check the highlighted fields.', fields)
  }
  if (err.name === 'CastError') return new ApiError(400, 'BAD_VALUE', 'A value in the request is not valid.')
  if (err.code === 11000) {
    const fields = Object.fromEntries(Object.keys(err.keyPattern || {}).map((name) => [name, 'This is already used.']))
    return new ApiError(409, 'DUPLICATE', 'That already exists.', fields)
  }
  return new ApiError(500, 'INTERNAL', 'Something went wrong. Please try again.')
}

// Express recognises an error handler by its four arguments.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err)
  const error = toApiError(err)
  if (error.status >= 500) console.error(err)
  res.status(error.status).json({ error: { code: error.code, message: error.message, fields: error.fields } })
}
