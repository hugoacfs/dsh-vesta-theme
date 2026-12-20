# Contributing to Vesta

Start a short-lived branch from `main` and open a pull request describing the user-visible change. For a layout change, include a screenshot from a synthetic profile. Check both desktop and phone widths.

Use Node.js 24.9 or later and the pnpm version in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
```

Run `pnpm exec playwright-core install webkit` and `pnpm run check:compat` to exercise the browser interface on stock DeepSeek Harness Web. Use the public extension points and keep the supported Harness versions in the README and package manifest in sync. The [development guide](docs/development.md) describes the source layout.

Releases use version tags on `main`. For a release, run `npm pack` from a clean checkout with the locked dependencies installed. The prepack hook builds the package. Run `pnpm run check:compat 0.2.2-rc.5 ./<tarball>.tgz` and `pnpm run check:compat 0.3.0-rc.3 ./<tarball>.tgz` against that file, then use the same tested tarball for the GitHub release and npm staging. Use the `latest` tag for regular releases and an explicit prerelease tag for preview releases. After approval, verify the registry tarball against the GitHub asset and test installation with the documented package spec. Report security concerns privately to the maintainer at the address in the package manifest.
