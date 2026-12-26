import { request } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import process from "node:process";

const EXPECTED_SERVICE = "cricket-backend";
const EXPECTED_ENVIRONMENT = "e2e";
const EXPECTED_DATABASE = "cricket-management-test";

async function verifyServer(context, url) {
  const response = await context.get(url);

  if (!response.ok()) {
    throw new Error(
      `E2E server verification failed: ${url}`
    );
  }

  const data = await response.json();

  if (
    data.service !== EXPECTED_SERVICE ||
    data.environment !== EXPECTED_ENVIRONMENT ||
    data.database !== EXPECTED_DATABASE
  ) {
    throw new Error(
      `Unsafe E2E environment detected: ${url}`
    );
  }
}

function resetTestDatabase() {
  const resetScript = fileURLToPath(
    new URL(
      "../../../cricket-backend/test-utils/resetE2EDatabase.js",
      import.meta.url
    )
  );

  execFileSync(
    process.execPath,
    [
      resetScript,
      "--confirm-e2e-reset",
    ],
    {
      stdio: "inherit",
      timeout: 60000,
    }
  );
}

async function verifyCleanDatabase(context) {
  const response = await context.get(
    "http://127.0.0.1:5174/api/tournaments"
  );

  if (!response.ok()) {
    throw new Error(
      "Unable to verify E2E database cleanup"
    );
  }

  const body = await response.json();

  if (
    body.success !== true ||
    body.count !== 0 ||
    !Array.isArray(body.data) ||
    body.data.length !== 0
  ) {
    throw new Error(
      "E2E database cleanup verification failed"
    );
  }
}

export default async function globalSetup() {
  const context = await request.newContext({
    timeout: 10000,
  });

  try {
    await verifyServer(
      context,
      "http://127.0.0.1:8001/"
    );

    await verifyServer(
      context,
      "http://127.0.0.1:5174/__e2e_backend"
    );

    console.log("E2E backend identity verified");
    console.log("E2E frontend proxy verified");
    console.log("E2E database isolation verified");

    resetTestDatabase();

    await verifyCleanDatabase(context);

    console.log("E2E database cleanup verified");
  } finally {
    await context.dispose();
  }
}