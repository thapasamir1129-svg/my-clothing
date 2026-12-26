import js from '@eslint/js'
import hooks from 'eslint-plugin-react-hooks'
import globals from 'globals'

// ESLint does not see that <Name /> uses Name, so this marks those names as used.
const jsxNames = { rules: { used: { create: (context) => ({ JSXOpeningElement({ name }) {
  while (name.type === 'JSXMemberExpression') name = name.object
  context.sourceCode.markVariableAsUsed(name.name, name)
} }) } } }

export default [
  { ignores: ['dist'] },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    plugins: { jsx: jsxNames, 'react-hooks': hooks },
    languageOptions: { globals: { ...globals.browser, ...globals.node }, parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      'jsx/used': 'error', 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'warn',
      'no-unused-vars': ['error', { ignoreRestSiblings: true, argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
]
