import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.strict, reactHooks.configs.flat.recommended],
    rules: {
      'no-restricted-globals': ['error', { name: 'fetch', message: 'Front end only: no network calls.' }],
    },
  },
  {
    // Screens get data through hooks, so the backend can be added later without changing them.
    files: ['src/pages/**', 'src/components/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['**/data/*'], message: 'Use a hook from src/hooks instead.' }] },
      ],
    },
  },
)
