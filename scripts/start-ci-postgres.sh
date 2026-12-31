#!/usr/bin/env bash
set -euo pipefail

# Start the test Postgres container for a CI job.
#
# GitHub Actions service containers can only pull from one registry, so a rate limit
# there fails the job before any project code runs (Docker Hub on 2026-12-16, ECR
# Public on 2026-12-27, 12-28, and 12-31). This pulls the same official image from
# whichever registry answers, then starts docker/docker-compose.test.yml, which sets
# the image version, credentials, database name, and health check.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE_FILE="${SCRIPT_DIR}/../docker/docker-compose.test.yml"

# Registries that carry the official image, in the order they are tried.
REGISTRIES="${CI_POSTGRES_REGISTRIES:-public.ecr.aws/docker/library docker.io/library}"
PULL_ROUNDS="${CI_POSTGRES_PULL_ROUNDS:-3}"
RETRY_DELAY="${CI_POSTGRES_RETRY_DELAY:-10}"
READY_TIMEOUT="${CI_POSTGRES_READY_TIMEOUT:-60}"
export TEST_DB_PORT="${TEST_DB_PORT:-5432}"

compose() {
  docker compose -f "$COMPOSE_FILE" "$@"
}

IMAGE="$(compose config --images postgres)"

pull_image() {
  local round registry
  for ((round = 1; round <= PULL_ROUNDS; round++)); do
    if ((round > 1)); then
      sleep "$RETRY_DELAY"
    fi
    for registry in $REGISTRIES; do
      echo "Pulling ${registry}/${IMAGE} (round ${round} of ${PULL_ROUNDS})"
      if docker pull --quiet "${registry}/${IMAGE}"; then
        docker tag "${registry}/${IMAGE}" "$IMAGE"
        return 0
      fi
      echo "::warning::Could not pull ${registry}/${IMAGE}"
    done
  done
  echo "::error::No registry could provide ${IMAGE}. Tried: ${REGISTRIES}"
  return 1
}

pull_image

if ! compose up --detach --pull never --wait --wait-timeout "$READY_TIMEOUT"; then
  echo "::error::Postgres was not ready within ${READY_TIMEOUT} seconds"
  compose logs
  exit 1
fi

echo "Postgres is ready on port ${TEST_DB_PORT}"
