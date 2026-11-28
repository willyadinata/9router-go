### build(docker): publish fork images to GHCR instead of the upstream Docker Hub repo

The release workflow pushed to `luqmenul/9router-go` on Docker Hub, an account
and namespace that belongs to the upstream project, using its own
`DOCKERHUB_*` secrets. A fork cannot push there, and a fork that supplied its
own credentials would still be aiming at someone else's namespace. The image
source is now derived from the repository, so every fork publishes to itself:

- `REGISTRY_IMAGE` is `ghcr.io/${{ github.repository }}` rather than a literal
  Docker Hub path.
- Authentication uses the workflow's own `GITHUB_TOKEN` (`packages: write`,
  already declared in `permissions`), so the two `DOCKERHUB_*` secrets are no
  longer required.
- The `environment: prod` gate is removed. It required a GitHub Environment by
  that name to exist in the repository, which a fresh fork has not created, and
  the job failed there before reaching the push.

`deploy/docker-compose.yml` already pointed at GHCR; its `router` and `migrate`
images are repointed from the upstream owner's namespace to this repository's.

Every other place that told a reader which image to pull carried the upstream
Docker Hub path, including the release announcement script, which would have
advertised a repository this workflow never pushes to. All of them are
repointed: `scripts/notify-telegram.sh` (now derived from `GITHUB_REPOSITORY`,
so the message follows the fork), `README.md`, `wiki/installation.md`,
`wiki/operations.md`, and the worked example in
`docs/TELEGRAM_RELEASE_NOTIFICATIONS.md`.

The `channel` job's tag list is registry-agnostic (`type=raw,value=<tag>`), so
`docker/metadata-action` needed no change.

Verified: all three YAML files parse, and `docker_tags` output carries no
registry prefix that would need rewriting.