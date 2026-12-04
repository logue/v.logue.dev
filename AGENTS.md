# AGENTS.md

This is an Astro (static output) site with Vue 3 islands and Carbon Web Components, using Vite+ for lint/format/test. Repository configuration is the source of truth; this file summarizes the project-specific conventions and workflows.

## Setup & Overview

- **Framework**: Astro (`output: 'static'`, config in `astro.config.ts`) + `@astrojs/vue` islands
- **UI**: `@carbon/web-components` (UI shell only for the frame; no side nav) + `@carbon/styles` (Gray 100 theme, grid, type)
- **State**: nanostores (`src/stores`), shared across islands. Pinia and Vue Router are not used.
- **Toolchain**: Astro CLI for dev/build; Vite+ (`vp`) for Oxlint, Oxfmt, Vitest, and staged hooks
- **Type checking**: `vize` (`vize check`) for `.vue`/`.ts`; `.astro` files are not type-checked until TypeScript 7.1 (`@astrojs/ts-content-mapper`). `astro check` does not support TypeScript 7.
- **Package manager**: pnpm, selected by the `packageManager` field in `package.json`

Check `package.json` for exact tool versions. Vite+ documentation is available in `node_modules/vite-plus/docs` or at <https://viteplus.dev/guide/>.

**Last updated**: 2026-12-04

### TypeScript

- `typescript` is TypeScript 7 (native). `vue-tsc` is not used; type checking runs through `vize` (`pnpm type-check`).
- Do not downgrade `typescript` or reintroduce `vue-tsc` without confirming `vize` still works.

## Vite+ commands

Use `vp <command>` for Vite+ built-in commands. Use `vp run <name>` for a `package.json` script or a task defined in `vite.config.ts`; a built-in command may have the same name as a script. Check `package.json` and `vite.config.ts` when unsure which command to run.

```bash
vp install       # Install dependencies using the package manager configured in package.json
pnpm dev         # Start the Astro dev server (/api is proxied to localhost:8788)
pnpm dev:functions # Serve Pages Functions on :8788 with wrangler (needs a prior build)
vp check         # Run the configured checks
pnpm build       # Run type-check and production build (astro build)
pnpm lint        # Run vize lint, Oxlint, and Oxfmt (project script)
vp test run      # Run unit tests once (project script: pnpm test:run)
pnpm test:e2e    # Run Playwright end-to-end tests
pnpm type-check  # Run vize check (tsconfig.app.json)
```

Use `vp toolchain` to inspect tool versions and relationships, or `vp toolchain <tool>` for a specific tool. Use `vp why <package>` to inspect why a package is installed. Run `vp <command> --help` for command-specific options.

## Linting, formatting, and testing

- Oxlint and Oxfmt are provided through Vite+. `pnpm lint` runs the configured lint and format scripts (`vize lint --type-aware`, `vp lint --fix`, `vp fmt`); `vp lint` and `vp fmt` can be run separately.
- ESLint, Prettier, and Stylelint are not used. Do not add them back.
- Git hooks live in `.vite-hooks/` (dispatcher installed by `vp config` via the `prepare` script). `pre-commit` runs `vp staged`, configured by the `staged` block in `vite.config.ts`.
- Lint rules, formatting options, and import sorting are configured in `vite.config.ts`.
- Mock external APIs, browser APIs, databases, and similar dependencies in tests; unit tests must not make real network requests.
- Run relevant tests when changing runtime behavior. `vp check` and `vp test` are the general Vite+ checks; use `vp run <script>` for project scripts that are not built-ins.

## Source conventions

- Vue islands use `<script setup lang="ts">` (Vapor mode is not used with `@astrojs/vue`). Do not weaken TypeScript strictness.
- Pages are `src/pages/*.astro`; the shared frame is `src/layouts/BaseLayout.astro`. Static parts are `.astro` components in `src/components`; client-side Vue islands live in `src/components/islands`. Stores go in `src/stores`, shared types in `src/types`.
- Colors: use Carbon tokens (`--cds-*`) for everything except the accent colors and fonts defined in `src/styles/global.scss`.
- Import Carbon web components per element (e.g. `@carbon/web-components/es/components/ui-shell/header.js`), not the whole package.
- Render icons at build time with `src/services/icons.ts` (Iconify) or `@carbon/icon-helpers`; do not ship icon sets to the client.
- Use the `@/` alias for internal modules instead of `../` imports. Unit tests under `src/**/__tests__/` are the exception and may import the component under test from the parent directory.
- Use multi-word component and file names (for example, `AreaHeader.astro`, `PageCover.vue`). Follow this convention even when it is not enforced by linting.
- Use the `VITE_APP_*` prefix for client-exposed environment variables (see `.env.example`), and do not commit `.env` files.

## Source of truth

Do not duplicate detailed configuration here. Check and update the relevant source files instead:

- Vite+ scripts and dependency versions: `package.json`
- Lint rules, formatting, import sorting, and Vite tasks: `vite.config.ts`
- Astro integrations, build configuration, and aliases (`@` → `src`, `~` → `node_modules`): `astro.config.ts`
- TypeScript: `tsconfig*.json`
- Vitest: the `test` block in `vite.config.ts` (there is no separate `vitest.config.ts`)
- Playwright: `playwright.config.ts`
- Dependency updates (taze): `taze.config.ts`
- pnpm settings (`minimumReleaseAge`, overrides): `pnpm-workspace.yaml`
- Editor settings and recommended extensions: `.vscode/settings.json`, `.vscode/extensions.json`
- Shared Copilot instructions: `.github/copilot-instructions.md`

If this file conflicts with executable configuration, follow the configuration and update this file.

## Documentation

- Vite: <https://vite.dev/llms.txt>
- Vitest: <https://vitest.dev/llms.txt>
- Vue: <https://vuejs.org/llms-full.txt>
- Astro: <https://docs.astro.build/llms.txt>
- Oxc (Oxlint / Oxfmt): <https://oxc.rs/llms.txt>

## Repository hygiene

- Keep changes within the requested scope and do not revert unrelated existing changes.
- Include a reason when disabling lint rules in comments (enforced by `eslint-comments/require-description`).
- Use pnpm for package operations. `minimumReleaseAge: 0` in `pnpm-workspace.yaml` is intentional; keep it to avoid auto-injected `minimumReleaseAgeExclude` entries.
- Only create commits or branches when requested.

## Git & PR Rules

- Commit messages follow **Conventional Commits**:
  ```
  feat(auth): add JWT refresh token rotation
  fix(api): handle 429 rate limit with exponential backoff
  docs: update README setup instructions
  ```
- PRs should be focused on a single purpose; aim for diffs under ~400 lines.
- Minimum **1 approving review** required before merging to `master`.
- PR description must include: what changed, how to test, and screenshots if UI is affected.
