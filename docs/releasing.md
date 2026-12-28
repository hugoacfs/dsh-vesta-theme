# Releasing

The theme is developed in a private repository and written here by its `scripts/make-public.mjs`, which lists everything that differs between the two. Make code changes there, or port a contribution back to it, so that the next release does not undo them.

1. Write the source into a branch of this repository, and review the diff.
2. Set `version` in `package.json` and add the changes to `CHANGELOG.md`. Point the README's links and images at the new tag.
3. `pnpm install`, `pnpm run typecheck`, `pnpm test`, then `npm pack` from a clean checkout.
4. `pnpm run check:compat 0.2.2-rc.5 ./<tarball>.tgz`, `pnpm run check:compat 0.3.0-rc.3 ./<tarball>.tgz` and `pnpm run check:compat 0.3.0-rc.4 ./<tarball>.tgz` on that file. On a host supported by both releases, install it over the previous release too, and check that saved settings survive.
5. Merge, tag the commit `v<version>`, and attach the tested tarball to the GitHub release. Mark a version with a suffix (`-rc.1`) as a pre-release.
6. Publish the same tarball to npm: `latest` for a regular release, an explicit tag (`--tag rc`) for a pre-release. Then compare the registry's checksum with the GitHub asset.
