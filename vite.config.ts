import { fileURLToPath, URL } from 'node:url';

import { defineConfig, configDefaults } from 'vite-plus';

const IGNORE_PATTERNS = [
  // AI agents skill docs.
  '**/.agent/**',
  '**/.agents/**',
  '**/.claude/**',
  '**/.cursor/**',
  '**/.windsurf/**',
  // Build intermediate artifacts.
  '**/.cache/**',
  '**/.data/**',
  '**/.mf/**',
  '**/.nitro/**',
  '**/.nuxt/**',
  '**/.pnpm/**',
  '**/.rstack/**',
  '**/.vitest/**',
  // Test coverage reports.
  '**/coverage/**',
  '**/playwright-report/**',
  '**/reports/**',
  '**/test-results/**',
  // Build artifacts.
  '**/dist/**',
  '**/target/**',
  '**/worker-configuration.d.ts',
  // Node modules
  '**/node_modules/**'
];

/**
 * Vite+ Configure (lint / fmt / test / staged)
 *
 * dev / build は Astro（astro.config.ts）が担当する。ここには Vite+ のツール設定だけを置く。
 * dev / build are handled by Astro (astro.config.ts); only Vite+ tool settings live here.
 *
 * @see {@link https://viteplus.dev/guide/}
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '~': fileURLToPath(new URL('./node_modules', import.meta.url))
    }
  },
  // Vitest config
  test: {
    environment: 'jsdom',
    exclude: [...configDefaults.exclude, 'e2e/**'],
    root: fileURLToPath(new URL('./', import.meta.url))
  },
  // Build Options
  // https://vitejs.dev/config/build-options.html
  build: {
    // Build Target
    // https://vitejs.dev/config/build-options.html#build-target
    target: 'esnext',
    // Minify option
    // https://vitejs.dev/config/build-options.html#build-minify
    minify: 'oxc'
    // Rollup Options
    // https://vitejs.dev/config/build-options.html#build-rollupoptions
  },
  staged: { '*': 'vp check --fix' },
  fmt: {
    ignorePatterns: IGNORE_PATTERNS,
    printWidth: 100,
    tabWidth: 2,
    useTabs: false,
    semi: true,
    singleQuote: true,
    trailingComma: 'none',
    bracketSpacing: true,
    bracketSameLine: false,
    arrowParens: 'avoid',
    endOfLine: 'lf',
    sortPackageJson: true,
    sortImports: {
      newlinesBetween: true,
      internalPattern: ['@/', '~/'],
      customGroups: [
        {
          groupName: 'framework',
          elementNamePattern: [
            'vue',
            'astro',
            'astro/**',
            '@astrojs/**',
            'nanostores',
            '@nanostores/**',
            '@vue/**',
            'vite-plus',
            'vite',
            'vitest',
            'vitest/**',
            '@vitejs/**'
          ]
        }
      ],
      groups: [
        'side_effect_style',
        'builtin',
        'framework',
        'external',
        'internal',
        ['parent', 'sibling', 'index'],
        'type',
        'unknown'
      ]
    },
    astro: true
  },
  lint: {
    plugins: [
      'eslint',
      'import',
      'jsdoc',
      'oxc',
      'promise',
      'typescript',
      'unicorn',
      'vitest',
      'vue'
    ],
    jsPlugins: [
      '@eslint-community/eslint-plugin-eslint-comments',
      'eslint-plugin-security',
      {
        name: 'vite-plus',
        specifier: 'vite-plus/oxlint-plugin'
      }
    ],
    categories: {
      correctness: 'error'
    },
    options: {
      typeAware: true,
      typeCheck: true
    },
    env: {
      builtin: true,
      browser: true
    },
    ignorePatterns: IGNORE_PATTERNS,
    rules: {
      'no-array-constructor': 'error',
      'no-unused-expressions': 'error',
      'typescript/no-duplicate-enum-values': 'error',
      'typescript/no-empty-object-type': 'error',
      'typescript/no-explicit-any': 'error',
      'typescript/no-extra-non-null-assertion': 'error',
      'typescript/no-misused-new': 'error',
      'typescript/no-namespace': 'error',
      'typescript/no-non-null-asserted-optional-chain': 'error',
      'typescript/no-require-imports': 'error',
      'typescript/no-this-alias': 'error',
      'typescript/no-unnecessary-type-constraint': 'error',
      'typescript/no-unsafe-declaration-merging': 'error',
      'typescript/no-unsafe-function-type': 'error',
      'typescript/no-wrapper-object-types': 'error',
      'typescript/prefer-as-const': 'error',
      'typescript/prefer-namespace-keyword': 'error',
      '@eslint-community/eslint-comments/disable-enable-pair': 'error',
      '@eslint-community/eslint-comments/no-aggregating-enable': 'error',
      '@eslint-community/eslint-comments/no-duplicate-disable': 'error',
      '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
      '@eslint-community/eslint-comments/no-unused-enable': 'error',
      'vite-plus/prefer-vite-plus-imports': 'error'
    },
    overrides: [
      {
        files: ['**/*.ts', '**/*.tsx', '**/*.mts', '**/*.cts', '**/*.vue'],
        rules: {
          'constructor-super': 'off',
          'getter-return': 'off',
          'no-class-assign': 'off',
          'no-const-assign': 'off',
          'no-dupe-class-members': 'off',
          'no-dupe-keys': 'off',
          'no-func-assign': 'off',
          'no-import-assign': 'off',
          'no-new-native-nonconstructor': 'off',
          'no-obj-calls': 'off',
          'no-redeclare': 'off',
          'no-setter-return': 'off',
          'no-this-before-super': 'off',
          'no-unreachable': 'off',
          'no-unsafe-negation': 'off',
          'no-var': 'error',
          'no-with': 'off',
          'prefer-const': 'error',
          'prefer-rest-params': 'error',
          'prefer-spread': 'error'
        }
      },
      {
        files: ['**/*.{vue,ts,mts,tsx}'],
        rules: {
          '@eslint-community/eslint-comments/require-description': 'error',
          'typescript/array-type': [
            'error',
            {
              default: 'array'
            }
          ],
          'typescript/ban-ts-comment': 'off',
          'typescript/consistent-generic-constructors': ['error', 'type-annotation'],
          'typescript/explicit-function-return-type': 'off',
          'typescript/strict-boolean-expressions': 'off',
          'typescript/triple-slash-reference': 'off',
          'no-unused-vars': [
            'error',
            {
              args: 'all',
              argsIgnorePattern: '^_',
              caughtErrors: 'all',
              caughtErrorsIgnorePattern: '^_',
              destructuredArrayIgnorePattern: '^_',
              varsIgnorePattern: '^_',
              ignoreRestSiblings: true
            }
          ],
          'import/default': 'off',
          'import/namespace': 'off',
          'import/no-default-export': 'off',
          'import/no-duplicates': 'warn',
          'import/no-named-as-default-member': 'off',
          'import/no-named-as-default': 'off',
          'import/no-relative-parent-imports': 'error',
          'security/detect-bidi-characters': 'warn',
          'security/detect-buffer-noassert': 'warn',
          'security/detect-child-process': 'warn',
          'security/detect-disable-mustache-escape': 'warn',
          'security/detect-eval-with-expression': 'warn',
          'security/detect-new-buffer': 'warn',
          'security/detect-no-csrf-before-method-override': 'warn',
          'security/detect-non-literal-fs-filename': 'warn',
          'security/detect-non-literal-regexp': 'warn',
          'security/detect-non-literal-require': 'warn',
          'security/detect-object-injection': 'warn',
          'security/detect-possible-timing-attacks': 'warn',
          'security/detect-pseudoRandomBytes': 'warn',
          'security/detect-unsafe-regex': 'warn'
        }
      },
      {
        files: ['*.vue', '**/*.vue'],
        rules: {
          'vue/component-definition-name-casing': 'warn',
          'vue/no-arrow-functions-in-watch': 'error',
          'vue/no-async-in-computed-properties': 'error',
          'vue/no-computed-properties-in-data': 'error',
          'vue/no-deprecated-data-object-declaration': 'error',
          'vue/no-deprecated-delete-set': 'error',
          'vue/no-deprecated-destroyed-lifecycle': 'error',
          'vue/no-deprecated-events-api': 'error',
          'vue/no-deprecated-model-definition': 'error',
          'vue/no-deprecated-props-default-this': 'error',
          'vue/no-deprecated-vue-config-keycodes': 'error',
          'vue/no-dupe-keys': 'error',
          'vue/no-export-in-script-setup': 'error',
          'vue/no-expose-after-await': 'error',
          'vue/no-lifecycle-after-await': 'error',
          'vue/no-multiple-slot-args': 'warn',
          'vue/no-required-prop-with-default': 'warn',
          'vue/no-reserved-component-names': 'error',
          'vue/no-reserved-keys': 'error',
          'vue/no-reserved-props': 'error',
          'vue/no-shared-component-data': 'error',
          'vue/no-side-effects-in-computed-properties': 'error',
          'vue/no-watch-after-await': 'error',
          'vue/prefer-import-from-vue': 'error',
          'vue/prop-name-casing': 'warn',
          'vue/require-default-prop': 'warn',
          'vue/require-prop-type-constructor': 'error',
          'vue/require-prop-types': 'warn',
          'vue/require-render-return': 'error',
          'vue/require-slots-as-functions': 'error',
          'vue/return-in-computed-property': 'error',
          'vue/return-in-emits-validator': 'error',
          'vue/valid-define-emits': 'error',
          'vue/valid-define-options': 'error',
          'vue/valid-define-props': 'error',
          'vue/valid-next-tick': 'error',
          'vue/define-emits-declaration': ['error', 'type-based'],
          'vue/define-props-declaration': ['error', 'type-based']
        }
      }
    ]
  }
});
