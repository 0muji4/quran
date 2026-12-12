import js from '@eslint/js';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import eslintReact from '@eslint-react/eslint-plugin';
import reactHooksPlugin from 'eslint-plugin-react-hooks';
import prettierConfig from 'eslint-config-prettier';
import prettierPlugin from 'eslint-plugin-prettier';
import globals from 'globals';

export default [
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/.next/**', '**/coverage/**', '**/src/gen/**']
  },

  js.configs.recommended,

  {
    files: ['**/*.{js,jsx,ts,tsx,cjs,mjs}'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaFeatures: { jsx: true },
        ecmaVersion: 'latest',
        sourceType: 'module'
      },
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.es2020
      }
    },
    plugins: {
      '@typescript-eslint': tsPlugin
    },
    rules: {
      ...tsPlugin.configs.recommended.rules,
      '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        // Enforce `import type` for type-only imports, but allow inline `import()`
        // type expressions (used by the `vi.importActual<typeof import('...')>` pattern).
        { prefer: 'type-imports', disallowTypeAnnotations: false }
      ],
      '@typescript-eslint/no-non-null-assertion': 'error',
      eqeqeq: ['error', 'smart'],
      'no-var': 'error',
      'prefer-const': 'error',
      // Forbid default exports. Packages re-enable them for files a framework
      // or tool requires them in.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ExportDefaultDeclaration',
          message:
            'Default exports are forbidden (Google TypeScript Style Guide). Use a named export.'
        }
      ]
    }
  },

  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    ...eslintReact.configs['recommended-typescript']
  },
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    rules: Object.fromEntries(
      Object.keys(eslintReact.configs['disable-conflict-eslint-plugin-react-hooks'].rules).map(
        (rule) => [rule.replace('react-hooks/', '@eslint-react/'), 'off']
      )
    )
  },

  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    plugins: {
      'react-hooks': reactHooksPlugin
    },
    rules: {
      ...reactHooksPlugin.configs.recommended.rules
    }
  },

  {
    plugins: {
      prettier: prettierPlugin
    },
    rules: {
      ...prettierConfig.rules,
      'prettier/prettier': ['warn', { endOfLine: 'auto' }]
    }
  }
];
