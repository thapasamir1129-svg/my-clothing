import { useForm as useHookForm } from 'react-hook-form'
import { rules } from './utils.js'

// checks: { fieldName: 'ruleName' or (value, allValues) => message }
export function findErrors(values, checks) {
  const errors = {}
  for (const [name, check] of Object.entries(checks)) {
    const message = typeof check === 'string' ? rules[check](values[name]) : check(values[name], values)
    if (message) errors[name] = { type: 'check', message }
  }
  return errors
}

// React Hook Form with the site's validation rules and controlled fields.
export function useForm(initial, checks = {}) {
  const hook = useHookForm({
    defaultValues: initial,
    shouldFocusError: false,
    resolver: (values) => {
      const errors = findErrors(values, checks)
      return Object.keys(errors).length ? { values: {}, errors } : { values, errors: {} }
    },
  })
  const { errors, isSubmitting } = hook.formState
  return {
    values: hook.watch(),
    errors: Object.fromEntries(Object.entries(errors).map(([name, e]) => [name, e.message])),
    busy: isSubmitting,
    set: (name, value) => { hook.setValue(name, value); hook.clearErrors(name) },
    setValues: (next) => hook.reset(typeof next === 'function' ? next(hook.getValues()) : next),
    setErrors: (fields) => Object.entries(fields).forEach(([name, message]) => hook.setError(name, { type: 'server', message })),
    validate: (only) => hook.trigger(only), // resolves to true when the fields are valid
    submit: (action) => (event) => {
      const el = event.currentTarget
      return hook.handleSubmit(
        (values) => action(values),
        () => setTimeout(() => el.querySelector('[aria-invalid="true"]')?.focus()), // take the shopper to the first mistake
      )(event)
    },
  }
}
