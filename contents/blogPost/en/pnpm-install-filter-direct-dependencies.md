---
id: i8Vk7pHT5J3GW4C4PxIC4
title: "Installing Only the Direct Dependencies You Need with pnpm 12.29's --filter"
slug: "pnpm-install-filter-direct-dependencies"
about: "pnpm 12.29.0 adds direct dependency selectors to pnpm install --filter, so a CI job that runs one formatter or linter can install just that tool from pnpm-lock.yaml instead of every dependency. This article covers the syntax and its behavior."
createdAt: "2026-12-11T20:16+09:00"
updatedAt: "2026-12-11T20:16+09:00"
tags: ["pnpm"]
thumbnail:
  url: "https://images.ctfassets.net/in6v9lxmm5c8/7KZ2A6F5Tt7UzZ5Ba88NVk/93b8414e688770d0cc46cef8d86881a3/mapo-tofu_21261-768x591.png"
  title: "麻婆豆腐のイラスト"
audio: null
selfAssessment:
  quizzes:
    - question: "With the direct dependency selector in pnpm 12.29.0, which command installs only the `dependencies` of the target package?"
      answers:
        - text: "`pnpm install --filter \"app>eslint@10\"`"
          correct: false
          explanation: "A dependency name cannot include a version, so this fails as a syntax error with `ERR_PNPM_INVALID_DEPENDENCY_SELECTOR`."
        - text: "`pnpm install --filter \"app>:prod\"`"
          correct: true
          explanation: "`:prod` is a pseudo-selector that matches `dependencies`, and the dependency name can be omitted when a dependency group is given."
        - text: "`pnpm install --filter \"!app>:dev\"`"
          correct: false
          explanation: "An excluding selector (`!`) cannot be combined with a direct dependency selector, so this fails as a syntax error."
        - text: "`pnpm install --filter \"app>:prod\" --dry-run`"
          correct: false
          explanation: "Direct dependency selectors cannot be used together with `--dry-run`."
published: true
---
It's common to want a CI workflow that only runs a Prettier format check or ESLint static analysis. Until now, though, `pnpm install` made you install everything listed in the project's `dependencies` and `devDependencies`, even if you only needed one tool. The larger the project, the more the cost of unpacking packages and binaries you never use adds up.

[pnpm 12.29.0](https://github.com/pnpm/pnpm/releases/tag/v12.29.0), released on December 10, 2026, adds a [selector syntax for direct dependencies](https://pnpm.io/filtering#dependency-selectors) to `pnpm install --filter`. By writing something like `--filter ".>eslint"` or `--filter "app>:prod"`, you can pick only the direct dependencies you need, along with their own dependencies (transitive dependencies), from the existing `pnpm-lock.yaml` and install them into `node_modules`.

This article explains what direct dependency selectors are good for, walks through the syntax rules, and checks how pnpm 12.29.0 behaves in a workspace project.

## The previous limitations and what this solves

pnpm already had ways to narrow down dependencies, but they had limits:

- The existing `--filter <project>`: you could only narrow by monorepo project, and every dependency of the selected project was installed
- `--prod` / `--dev` / `--no-optional`: you could narrow by dependency group, but when `devDependencies` mixes Prettier, ESLint, TypeScript, a test runner, and so on, you couldn't pick just one of them

The direct dependency selector (`<package_selector>><dependency>`) added in pnpm 12.29.0 improves on this:

- Each CI job installs only the tools it needs: a job dedicated to format checking only has to run `pnpm install --filter ".>prettier"`
- In a monorepo, you can choose what to install per project: install only one app's `dependencies` with `app>:prod`, or combine it with a regular `--filter` to say "all dependencies for the shared package, only `dependencies` for the app"

## Basic syntax of direct dependency selectors

To narrow down direct dependencies, pass `pnpm install` the `--filter` (or `-F`) option with a project selector followed by `>` and a dependency name or dependency group.

```bash
pnpm install --filter "<package_selector>><dependency>"
```

Most shells interpret `>` as a redirect to a file, so always wrap the whole selector in quotes.

### Package names, multiple selectors, and glob patterns

To install only `eslint` from the project in the current directory (`.`), write:

```bash
pnpm install --filter ".>eslint"
```

To install several direct dependencies, repeat the `--filter` option:

```bash
pnpm install --filter ".>eslint" --filter ".>prettier"
```

Dependency names also accept glob patterns. For example, to install only the type definitions under the `@types/` scope for the `app` package:

```bash
pnpm install --filter "app>@types/*"
```

### Dependency groups (`:prod`, `:dev`, `:optional`)

Appending `:prod`, `:dev`, or `:optional` to a dependency name limits the selection to direct dependencies in `dependencies`, `devDependencies`, or `optionalDependencies`, respectively. When you specify a dependency group, you can omit the dependency name.

```bash
# Install only app's dependencies
pnpm install --filter "app>:prod"

# Install only the @types/* packages in app's devDependencies
pnpm install --filter "app>@types/*:dev"
```

!> An install with a direct dependency selector works only from the contents of `pnpm-lock.yaml`, just like `--frozen-lockfile`. It fails if the lockfile is out of sync with `package.json`, or if a selector matches no direct dependency (`ERR_PNPM_NO_MATCHING_DEPENDENCY`). Direct dependency selectors also work only with `pnpm install`, and cannot be combined with `--no-frozen-lockfile`, `--lockfile-only`, `--dry-run`, `--filter-prod`, and a few others.

## Trying it out

From here on, we'll use a minimal workspace project to check how pnpm 12.29.0 behaves.

The setup has `eslint` and `prettier` at the root, plus two packages underneath: `app` and `@demo/shared`.

```yaml:pnpm-workspace.yaml
packages:
  - "packages/*"
```

The root `package.json` puts the lint and format-check tools in `devDependencies`.

```json:package.json
{
  "name": "pnpm-install-filter-demo",
  "private": true,
  "scripts": {
    "lint": "eslint .",
    "format:check": "prettier --check ."
  },
  "devDependencies": {
    "eslint": "^10.16.0",
    "prettier": "^3.5.3"
  }
}
```

`packages/app/package.json` has `hono` and the workspace package `@demo/shared` in `dependencies`, and TypeScript plus type definitions in `devDependencies`.

```json:packages/app/package.json
{
  "name": "app",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "dependencies": {
    "@demo/shared": "workspace:*",
    "hono": "^4.7.4"
  },
  "devDependencies": {
    "@types/node": "^22.15.0",
    "@types/estree": "^1.0.7",
    "typescript": "^5.8.3"
  }
}
```

`packages/shared/package.json` has `picocolors` in `dependencies` and `typescript` in `devDependencies`.

```json:packages/shared/package.json
{
  "name": "@demo/shared",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "main": "index.js",
  "dependencies": {
    "picocolors": "^1.1.1"
  },
  "devDependencies": {
    "typescript": "^5.8.3"
  }
}
```

Running `pnpm install --frozen-lockfile` installed 84 packages across the whole workspace.

```bash
pnpm install --frozen-lockfile
```

```text
✓ Lockfile passes supply-chain policies
· Lockfile is up to date, resolution step is skipped
Packages: +84 (100% reused)
++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++

Done in 196ms using pnpm v12.29.0
```

### Installing a single root tool

Starting from the same clean state, install only the root's `prettier`.

```bash
pnpm install --filter ".>prettier"
```

```text
✓ Lockfile passes supply-chain policies
· Lockfile is up to date, resolution step is skipped
Packages: +1 (100% reused)
+

Done in 356ms using pnpm v12.29.0
```

Only one package, `prettier`, was installed. Only `prettier` is linked into the root `node_modules`, and you can run `node_modules/.bin/prettier`.

Next, switch to `eslint` without deleting `node_modules`.

```bash
pnpm install --filter ".>eslint"
```

```text
✓ Lockfile passes supply-chain policies
· Lockfile is up to date, resolution step is skipped
Packages: +78 (100% reused)
++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++

devDependencies:
+ eslint 10.16.0
- prettier 3.10.2

Done in 209ms using pnpm v12.29.0
```

`eslint` and its transitive dependencies (78 packages in total) were installed, and `prettier 3.10.2`, which the selector no longer includes, was removed from `node_modules`. In other words, a direct dependency selector automatically removes dependencies outside its selection. To keep both, list them side by side as in `--filter ".>eslint" --filter ".>prettier"`.

### Using globs and `:prod` in a monorepo

Next, starting from an empty `node_modules`, install only `app`'s type definition packages with a glob.

```bash
pnpm install --filter "app>@types/*"
```

```text
✓ Lockfile passes supply-chain policies
· Lockfile is up to date, resolution step is skipped
Packages: +3 (100% reused)
+++

Done in 137ms using pnpm v12.29.0
```

Only three packages were installed, `@types/estree`, `@types/node`, and `undici-types` (a dependency of `@types/node`), and they were linked into `packages/app/node_modules/@types`.

Then, starting again from an empty `node_modules`, install only `app`'s `dependencies` with `:prod`.

```bash
pnpm install --filter "app>:prod"
```

```text
✓ Lockfile passes supply-chain policies
· Lockfile is up to date, resolution step is skipped
Packages: +1 (100% reused)
+

Done in 148ms using pnpm v12.29.0
```

This time, only one package, `hono`, was installed. `packages/app/node_modules` gets symlinks to `hono` and `@demo/shared`, but `picocolors`, which `@demo/shared` depends on, is not installed into `packages/shared/node_modules`.

That's because `app>:prod` targets only the `app` project. The dependencies of workspace packages that `--filter` did not select (here, `@demo/shared`) are not part of the install, so even though the symlink to `@demo/shared` is created, the `picocolors` it depends on is not installed.

If you also want to install the `dependencies` of workspace packages that the project depends on, put the existing graph operator `...` before the `>`, as in `app...>:prod`.

```bash
pnpm install --filter "app...>:prod"
```

```text
Scope: 2 of 3 workspace projects

✓ Lockfile passes supply-chain policies
· Lockfile is up to date, resolution step is skipped
Packages: +2 (100% reused)
++

Done in 179ms using pnpm v12.29.0
```

The two installed packages are `app`'s `hono` and `@demo/shared`'s `picocolors`. `app...` selects two projects: `app` and its workspace dependency `@demo/shared` (`Scope: 2 of 3 workspace projects`). Because `>:prod` applies to both selected projects, `typescript` in `@demo/shared`'s `devDependencies` is not installed.

## Summary

- With `pnpm install --filter "<project>><dependency>"`, added in pnpm 12.29.0, you can install only the specified direct dependencies and their transitive dependencies into `node_modules` from the existing `pnpm-lock.yaml`
- Dependencies can be specified by package name, by glob (`app>@types/*`), or with dependency group modifiers (`:prod`, `:dev`, `:optional`), and the whole selector must be quoted so the shell doesn't interpret `>`
- In a monorepo, to apply `:prod` and similar modifiers to the workspace packages a project depends on as well, write `app...>:prod` instead of `app>:prod`, putting `...` before the `>`

## References

- [Filtering - `--filter "<package_selector>><dependency>"` | pnpm](https://pnpm.io/filtering#dependency-selectors)
- [pnpm install - `--filter <package_selector>` | pnpm](https://pnpm.io/cli/install#--filter-package_selector)
- [Release pnpm 12.29 (v12.29.0) · pnpm/pnpm](https://github.com/pnpm/pnpm/releases/tag/v12.29.0)
- [PR #18792: feat(install): install some direct dependencies via --filter · pnpm/pnpm](https://github.com/pnpm/pnpm/pull/18792)
- [Build Settings - verifyDepsBeforeRun | pnpm](https://pnpm.io/settings/build#verifydepsbeforerun)
