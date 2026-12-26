// An error that is safe to show to the person using the site.
export class ApiError extends Error {
  constructor(status, code, message, fields = {}) {
    super(message)
    Object.assign(this, { status, code, fields })
  }
}
