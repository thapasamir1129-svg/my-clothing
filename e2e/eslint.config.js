import js from '@eslint/js'
import globals from 'globals'

export default [
  { ignores: ['site'] },
  js.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    // Leaving a field out with { secret, ...rest } is fine, and so is an unused name that starts with _.
    rules: { 'no-unused-vars': ['error', { ignoreRestSiblings: true, argsIgnorePattern: '^_', varsIgnorePattern: '^_' }] },
  },
]
