# AGENTS.md

This is an Astro (static output) site with Vue 3 islands and Carbon Web Components, deployed to Cloudflare Workers, using Vite+ for lint/format/test. Repository configuration is the source of truth; this file summarizes the project-specific conventions and workflows.

## Setup & Overview

- **Framework**: Astro (`output: 'static'`, config in `astro.config.ts`) + `@astrojs/vue` islands
- **UI**: `@carbon/web-components` (UI shell only for the frame; no side nav) + `@carbon/styles` (Gray 100 theme, grid, type)
- **Avatar**: [`vue-vrm`](https://logue.dev/vue-vrm/) renders the VRM model and plays VRMA motions; this repository only adds post effects on top
- **Backend**: a Cloudflare Worker (`functions/worker.ts`) handles `/api/*`; everything else is served from `dist/` as static assets. No Astro adapter is used.
- **State**: nanostores (`src/stores`), shared across islands. Pinia and Vue Router are not used.
- **Toolchain**: Astro CLI for dev/build; Vite+ (`vp`) for Oxlint, Oxfmt, Vitest, and staged hooks
- **Type checking**: `vize` (`vize check`) for `.vue`/`.ts`; `.astro` files are not type-checked until TypeScript 7.1 (`@astrojs/ts-content-mapper`). `astro check` does not support TypeScript 7.
- **Package manager**: pnpm, selected by the `packageManager` field in `package.json`

Check `package.json` for exact tool versions. Vite+ documentation is available in `node_modules/vite-plus/docs` or at <https://viteplus.dev/guide/>.

**Last updated**: 2026-12-15

### TypeScript

- `typescript` is TypeScript 7 (native). `vue-tsc` is not used; type checking runs through `vize` (`pnpm type-check`).
- Do not downgrade `typescript` or reintroduce `vue-tsc` without confirming `vize` still works.

## Vite+ commands

Use `vp <command>` for Vite+ built-in commands. Use `vp run <name>` for a `package.json` script or a task defined in `vite.config.ts`; a built-in command may have the same name as a script. Check `package.json` and `vite.config.ts` when unsure which command to run.

```bash
vp install       # Install dependencies using the package manager configured in package.json
pnpm dev         # Start the Astro dev server (/api is proxied to localhost:8788)
pnpm dev:functions # Serve the Worker (functions/worker.ts) on :8788 (needs a prior build)
pnpm run deploy  # Build and deploy to Cloudflare Workers (do not run bare `cf deploy` / `cf build`; see wrangler.config.ts)
vp check         # Run the configured checks
pnpm build       # Run type-check and production build (astro build)
pnpm lint        # Run vize lint, Annealer, Oxlint, and Oxfmt (project script)
vp test run      # Run unit tests once (there are no tests yet)
pnpm type-check  # Run vize check (tsconfig.json and functions/tsconfig.json)
```

Use `vp toolchain` to inspect tool versions and relationships, or `vp toolchain <tool>` for a specific tool. Use `vp why <package>` to inspect why a package is installed. Run `vp <command> --help` for command-specific options.

## Linting, formatting, and testing

- Oxlint and Oxfmt are provided through Vite+. `pnpm lint` runs the configured lint and format scripts (`vize lint --type-aware`, `anyl --write`, `vp lint --fix`, `vp fmt`); `vp lint` and `vp fmt` can be run separately.
- ESLint, Prettier, and Stylelint are not used. Do not add them back.
- Git hooks live in `.vite-hooks/` (dispatcher installed by `vp config` via the `prepare` script). `pre-commit` runs `vp staged`, configured by the `staged` block in `vite.config.ts`.
- Lint rules, formatting options, and import sorting are configured in `vite.config.ts`.
- There are no tests yet. When adding them, use Vitest under `src/**/__tests__/`.
- Mock external APIs, browser APIs, databases, and similar dependencies in tests; unit tests must not make real network requests.
- Run relevant tests when changing runtime behavior. `vp check` and `vp test` are the general Vite+ checks; use `vp run <script>` for project scripts that are not built-ins.

## Source conventions

- Vue islands use `<script setup lang="ts">` (Vapor mode is not used with `@astrojs/vue`). Do not weaken TypeScript strictness.
- Pages are `src/pages/*.astro`; the shared frame is `src/layouts/ShellLayout.astro`. Static parts are `.astro` components in `src/components`; client-side Vue islands live in `src/components/islands`. Logic extracted from islands goes in `src/composables`, stores in `src/stores`.
- Sub-components of an island go in a feature directory (e.g. `src/components/contact`). Translations (vue-i18n) live in `src/i18n/locales`; `en.ts` defines the schema the other locales must match. Only the contact form and the About modal are translated so far.
- Colors: use Carbon tokens (`--cds-*`) for everything except the accent colors and fonts defined in `src/styles/styles.scss`.
- Import Carbon web components per element (e.g. `@carbon/web-components/es/components/ui-shell/header.js`), not the whole package.
- Render icons at build time with `src/services/icons.ts` (Iconify); do not ship icon sets to the client.
- Use the `@/` alias for internal modules instead of `../` imports. Unit tests under `src/**/__tests__/` are the exception and may import the component under test from the parent directory.
- Use multi-word component and file names (for example, `AreaHeader.astro`, `PageCover.vue`). Follow this convention even when it is not enforced by linting.
- Client-exposed environment variables use the `VITE_*` prefix (see `.env.example`) and are typed in `src/env.d.ts`. Worker secrets go in `.dev.vars` locally and must also be declared in `cloudflare.config.ts`. Do not commit `.env` or `.dev.vars`.
- Site content (achievements, navigation, links) lives in `src/data/*.yaml`. When adding a field, update both the Zod schema in `src/content.config.ts` and the JSON Schema in `src/schemas/`.
- When adding an API route, put the handler in `functions/api/` and register it in `functions/worker.ts`; there is no file-based routing.
- Do not call `/api/vrm/<ID>` casually in tests or checks: it rotates the VRoid Hub refresh token stored in KV.

## Source of truth

Do not duplicate detailed configuration here. Check and update the relevant source files instead:

- Vite+ scripts and dependency versions: `package.json`
- Lint rules, formatting, import sorting, and Vite tasks: `vite.config.ts`
- Astro integrations, build configuration, and aliases (`@` → `src`, `~` → `node_modules`): `astro.config.ts`
- Cloudflare Worker (name, bindings, asset routing): `cloudflare.config.ts`; its build settings: `wrangler.config.ts`
- TypeScript: `tsconfig.json` (site and config files), `functions/tsconfig.json` (Worker)
- Vitest: the `test` block in `vite.config.ts` (there is no separate `vitest.config.ts`)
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
- Annealer: <https://logue.dev/annealer/llms.txt>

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

<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Imports

Import `defineConfig` from `vite-plus` in `vite.config.ts`. Import test APIs from `vite-plus/test`, for example `import { describe, expect, it } from 'vite-plus/test'`, not from `vitest`. A single `vite-plus` install provides them.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->
