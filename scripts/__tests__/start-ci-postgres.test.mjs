// @vitest-environment node

import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

const SCRIPT = fileURLToPath(new URL("../start-ci-postgres.sh", import.meta.url));

// Stands in for Docker: logs each call and refuses pulls from FAKE_FAILING_REGISTRIES.
const FAKE_DOCKER = `#!/usr/bin/env bash
echo "$*" >> "$FAKE_DOCKER_LOG"
case "$*" in
  *"config --images"*) echo "postgres:19" ;;
  "pull "*)
    for registry in $FAKE_FAILING_REGISTRIES; do
      if [[ "$*" == *" $registry/"* ]]; then
        echo "error from registry: Data limit exceeded" >&2
        exit 1
      fi
    done
    ;;
  *" up "*) exit "\${FAKE_UP_STATUS:-0}" ;;
esac
`;

let tmpDir;

beforeEach(() => {
  tmpDir = mkdtempSync(path.join(os.tmpdir(), "start-ci-postgres-"));
  writeFileSync(path.join(tmpDir, "docker"), FAKE_DOCKER);
  chmodSync(path.join(tmpDir, "docker"), 0o755);
});

afterEach(() => {
  rmSync(tmpDir, { force: true, recursive: true });
});

function runScript(env = {}) {
  const logPath = path.join(tmpDir, "docker.log");
  const result = spawnSync("bash", [SCRIPT], {
    encoding: "utf8",
    env: {
      PATH: `${tmpDir}${path.delimiter}${process.env.PATH}`,
      FAKE_DOCKER_LOG: logPath,
      FAKE_FAILING_REGISTRIES: "",
      CI_POSTGRES_RETRY_DELAY: "0",
      ...env,
    },
  });
  const calls = readFileSync(logPath, "utf8").trim().split("\n");

  return {
    status: result.status,
    stdout: result.stdout,
    calls,
    pulls: calls.filter((call) => call.startsWith("pull ")).map((call) => call.split(" ").at(-1)),
    started: calls.some((call) => call.includes(" up ")),
  };
}

const ECR_IMAGE = "public.ecr.aws/docker/library/postgres:19";
const DOCKER_HUB_IMAGE = "docker.io/library/postgres:19";

describe("start-ci-postgres.sh", () => {
  it("uses ECR Public alone when it answers", () => {
    const { status, pulls, calls, started } = runScript();

    expect(status).toBe(0);
    expect(pulls).toEqual([ECR_IMAGE]);
    expect(calls).toContain(`tag ${ECR_IMAGE} postgres:19`);
    expect(started).toBe(true);
  });

  it("falls back to Docker Hub when ECR Public refuses the pull", () => {
    const { status, pulls, calls, started } = runScript({
      FAKE_FAILING_REGISTRIES: "public.ecr.aws/docker/library",
    });

    expect(status).toBe(0);
    expect(pulls).toEqual([ECR_IMAGE, DOCKER_HUB_IMAGE]);
    expect(calls).toContain(`tag ${DOCKER_HUB_IMAGE} postgres:19`);
    expect(started).toBe(true);
  });

  it("fails after the last round when every registry refuses", () => {
    const { status, stdout, pulls, started } = runScript({
      CI_POSTGRES_PULL_ROUNDS: "2",
      FAKE_FAILING_REGISTRIES: "public.ecr.aws/docker/library docker.io/library",
    });

    expect(status).toBe(1);
    expect(stdout).toContain("::error::No registry could provide postgres:19");
    expect(pulls).toEqual([ECR_IMAGE, DOCKER_HUB_IMAGE, ECR_IMAGE, DOCKER_HUB_IMAGE]);
    expect(started).toBe(false);
  });

  it("fails with the container logs when Postgres does not become ready", () => {
    const { status, stdout, calls } = runScript({ FAKE_UP_STATUS: "1" });

    expect(status).toBe(1);
    expect(stdout).toContain("::error::Postgres was not ready within 60 seconds");
    expect(calls.at(-1)).toMatch(/ logs$/);
  });
});
