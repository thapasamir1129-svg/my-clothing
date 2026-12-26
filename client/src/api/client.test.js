import { expect, test } from 'vitest'
import { toApiError } from './client.js'

test('keeps the message and field errors sent by the server', () => {
  const e = toApiError({ response: { status: 422, data: { error: { code: 'VALIDATION', message: 'Check the form.', fields: { email: 'Taken' } } } } })
  expect(e).toMatchObject({ status: 422, code: 'VALIDATION', message: 'Check the form.', fields: { email: 'Taken' } })
})

test('handles a crash page that is not JSON', () => {
  expect(toApiError({ response: { status: 502, data: '<html>' } })).toMatchObject({ status: 502, code: 'UNKNOWN', fields: {} })
})

test('handles no connection', () => {
  expect(toApiError({})).toMatchObject({ status: 0, code: 'NETWORK' })
})
