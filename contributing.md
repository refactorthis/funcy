# Contributing

The key design principles of funcy are as follows:

- Sensible Defaults - Best practice and sensible options by default. Get going straight away without config.
- Progressive Disclosure - We keep interfaces simple and abstracted. Everything should be customisable, but hidden by default. See [progressive disclosure](https://en.wikipedia.org/wiki/Progressive_disclosure).
- All-In-One - Find everything you need by code-completion via the one interface.
- Performant - lazy loading, tree shaking, and profiling of pipelines.
- Extensible - Configurable, and options to extend the middy pipeline where needed.

## Getting Started

This repository enforces pnpm usage. You must [install pnpm](https://pnpm.io/installation) to use this repository.

Once installed, run the following locally:

```bash
# Install packages
pnpm install

# Run transpilation and tests
pnpm run typecheck
pnpm test
```

## Repository layout

funcy is architected as a single package in the `package` directory.

- `package/src/core` - core funcy concerns
- `package/src/integrations` - various integrations for building services using funcy
- `package/test` - test helpers and mocks
- `examples` - example projects showing the use of funcy
- `docs` - documentation

## Making a change

- Ensure you have forked the public repository and made your changes in a branch on your local fork.
- All changes must have corresponding test coverage in the same commit.
- Run all tests and typecheck locally again before raising a PR.
- Raise the PR to the main repository, requesting review from a core contributor.

## Documentation

If your changes involve new features or modifications to existing functionality, please update the relevant documentation. This includes:

- Inline code comments
- README.md files
- API documentation (if applicable)
- Update examples in the `/examples` directory if necessary

## Commit Messages

We follow the [Conventional Commits](https://www.conventionalcommits.org/) specification. Please ensure your commit messages are structured as follows:

```
<type>[optional scope]: <description>

<body>

[optional footer(s)]
```

Releases are automated via [semantic-release](https://semantic-release.org) on merge to `main`:

| commit type                                 | release                                                      |
| ------------------------------------------- | ------------------------------------------------------------ |
| `fix:`                                      | patch                                                        |
| `feat:`                                     | minor                                                        |
| `feat!: ...` or `BREAKING CHANGE:` footer   | minor while pre-1.0 (0.x convention) — see `.releaserc.json` |
| `docs:`, `chore:`, `test:`, `build:`, `ci:` | none                                                         |

Internal tooling (benchmarks, CI, examples) must use `chore`/`build`/`test` — not `feat` — so it does not trigger a release or appear in user-facing release notes.

When cutting 1.0.0, remove the `releaseRules` override from `.releaserc.json` so breaking changes resume releasing as major.

## Code Style and Linting

We use ESLint and Prettier to maintain consistent code style. Before submitting a pull request, please ensure your code passes the linting and formatting checks.
