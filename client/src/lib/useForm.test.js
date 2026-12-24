import { expect, test } from 'vitest'
import { findErrors } from './useForm.js'

test('uses named rules and custom checks', () => {
  const checks = { email: 'email', confirm: (v, all) => (v === all.password ? '' : 'Passwords do not match.') }
  expect(findErrors({ email: 'bad', password: 'a', confirm: 'b' }, checks)).toMatchObject({
    email: { message: 'Enter a valid email address.' }, confirm: { message: 'Passwords do not match.' },
  })
  expect(findErrors({ email: 'a@b.co', password: 'a', confirm: 'a' }, checks)).toEqual({})
})
