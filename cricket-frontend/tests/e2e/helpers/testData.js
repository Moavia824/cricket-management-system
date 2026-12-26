import { expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

const E2E_BASE_URL = "http://127.0.0.1:5174";

async function assertSafeEnvironment(request) {
  const response = await request.get(
    `${E2E_BASE_URL}/__e2e_backend`
  );

  expect(response.ok()).toBeTruthy();

  expect(await response.json()).toEqual({
    service: "cricket-backend",
    environment: "e2e",
    database: "cricket-management-test",
  });
}

async function createResource(
  request,
  endpoint,
  data
) {
  await assertSafeEnvironment(request);

  const response = await request.post(
    `${E2E_BASE_URL}/api/${endpoint}`,
    { data }
  );

  expect(
    response.status(),
    `Failed to create ${endpoint}`
  ).toBe(201);

  const body = await response.json();

  expect(body.success).toBe(true);
  expect(body.data).toBeDefined();
  expect(body.data._id).toBeTruthy();

  return body.data;
}

export async function createTestTournament(
  request,
  overrides = {}
) {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  return createResource(
    request,
    "tournaments",
    {
      name: `E2E Cup ${randomUUID().slice(0, 8)}`,
      format: "Custom",
      overs: 2,

      startDate: new Date(
        now + day
      ).toISOString(),

      endDate: new Date(
        now + 3 * day
      ).toISOString(),

      ...overrides,
    }
  );
}

export async function createTestTeam(
  request,
  tournamentId,
  { name, shortName }
) {
  return createResource(
    request,
    "teams",
    {
      name,
      shortName,
      tournament: tournamentId,
    }
  );
}

export async function createTestPlayer(
  request,
  teamId,
  { name, role = "ALL_ROUNDER" }
) {
  return createResource(
    request,
    "players",
    {
      name,
      role,
      team: teamId,
    }
  );
}

export async function createTestMatch(
  request,
  {
    tournamentId,
    teamAId,
    teamBId,
    matchDate,
  }
) {
  return createResource(
    request,
    "matches",
    {
      tournament: tournamentId,
      teamA: teamAId,
      teamB: teamBId,
      matchDate,
    }
  );
}