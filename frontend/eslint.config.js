import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.strict, reactHooks.configs.flat.recommended],
    rules: {
      // Network calls go through src/api.ts only, called from the data layer (src/data), never from screens.
      'no-restricted-globals': ['error', { name: 'fetch', message: 'Call the backend through src/api.ts.' }],
    },
  },
  { files: ['src/api.ts'], rules: { 'no-restricted-globals': 'off' } },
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
