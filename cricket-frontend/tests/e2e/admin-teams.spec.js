import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import {
  createTestTournament,
  createTestTeam,
  createTestPlayer,
} from "./helpers/testData.js";

const ADMIN_TEAMS_URL = "/admin/teams";

function uniqueName(prefix) {
  return `${prefix} ${randomUUID().slice(0, 8)}`;
}

function teamRow(page, name) {
  return page
    .getByRole("table", {
      name: "Teams",
      exact: true,
    })
    .getByRole("row")
    .filter({
      has: page.getByText(name, {
        exact: true,
      }),
    });
}

async function openCreateForm(page) {
  await page.goto(ADMIN_TEAMS_URL);

  await page
    .getByRole("button", {
      name: "Create Team",
      exact: true,
    })
    .click();

  await expect(
    page.getByRole("heading", {
      name: "Create Team",
      exact: true,
    })
  ).toBeVisible();

  return page.locator("form");
}

async function getTeam(request, teamId) {
  const response = await request.get(
    `/api/teams/${teamId}`
  );

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);

  return body.data;
}

test.describe("Admin Team Management", () => {
  test("creates a team with tournament association", async ({
    page,
    request,
  }) => {
    const tournament =
      await createTestTournament(request);

    const name = uniqueName("E2E Create Team");

    const form = await openCreateForm(page);

    await form
      .getByLabel("Team Name", {
        exact: true,
      })
      .fill(name);

    await form
      .getByLabel("Short Name", {
        exact: true,
      })
      .fill("ect");

    // Short name should automatically become uppercase.
    await expect(
      form.getByLabel("Short Name", {
        exact: true,
      })
    ).toHaveValue("ECT");

    await form
      .getByLabel("Tournament", {
        exact: true,
      })
      .selectOption(tournament._id);

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            "/api/teams" &&
          response.request().method() === "POST"
      ),

      form
        .getByRole("button", {
          name: "Create Team",
          exact: true,
        })
        .click(),
    ]);

    expect(response.status()).toBe(201);

    const body = await response.json();

    expect(body.success).toBe(true);
    expect(body.data._id).toBeTruthy();

    await expect(
      page.getByText("Team created successfully", {
        exact: true,
      })
    ).toBeVisible();

    const row = teamRow(page, name);

    await expect(row).toBeVisible();

    await expect(
      row.getByRole("cell", {
        name: "ECT",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      row.getByRole("link", {
        name: tournament.name,
        exact: true,
      })
    ).toBeVisible();

    const saved = await getTeam(
      request,
      body.data._id
    );

    expect(saved.name).toBe(name);
    expect(saved.shortName).toBe("ECT");

    expect(saved.tournament._id).toBe(
      tournament._id
    );

    await page.reload();

    await expect(
      teamRow(page, name)
    ).toBeVisible();
  });

  test("searches teams and filters by tournament", async ({
    page,
    request,
  }) => {
    const tournamentA =
      await createTestTournament(request);

    const tournamentB =
      await createTestTournament(request);

    const teamA = await createTestTeam(
      request,
      tournamentA._id,
      {
        name: uniqueName("E2E Falcons"),
        shortName: "FLC",
      }
    );

    const teamB = await createTestTeam(
      request,
      tournamentB._id,
      {
        name: uniqueName("E2E Titans"),
        shortName: "TTN",
      }
    );

    await page.goto(ADMIN_TEAMS_URL);

    const rowA = teamRow(page, teamA.name);
    const rowB = teamRow(page, teamB.name);

    await expect(rowA).toBeVisible();
    await expect(rowB).toBeVisible();

    const search = page.getByRole("searchbox", {
      name: "Search teams",
      exact: true,
    });

    const tournamentFilter = page.getByLabel(
      "Filter teams by tournament"
    );

    // Search by team name.
    await search.fill(teamA.name);

    await expect(rowA).toBeVisible();
    await expect(rowB).toHaveCount(0);

    // Search by short name.
    await search.fill("ttn");

    await expect(rowB).toBeVisible();
    await expect(rowA).toHaveCount(0);

    // Reset search.
    await search.fill("");

    await expect(rowA).toBeVisible();
    await expect(rowB).toBeVisible();

    // Filter by tournament.
    await tournamentFilter.selectOption(
      tournamentA._id
    );

    await expect(rowA).toBeVisible();
    await expect(rowB).toHaveCount(0);

    await tournamentFilter.selectOption(
      tournamentB._id
    );

    await expect(rowB).toBeVisible();
    await expect(rowA).toHaveCount(0);

    // Reset tournament filter.
    await tournamentFilter.selectOption("ALL");

    await expect(rowA).toBeVisible();
    await expect(rowB).toBeVisible();
  });

  test("updates a team without changing tournament association", async ({
    page,
    request,
  }) => {
    const tournament =
      await createTestTournament(request);

    const team = await createTestTeam(
      request,
      tournament._id,
      {
        name: uniqueName("E2E Original Team"),
        shortName: "EOT",
      }
    );

    const updatedName = uniqueName(
      "E2E Updated Team"
    );

    await page.goto(ADMIN_TEAMS_URL);

    await teamRow(page, team.name)
      .getByRole("button", {
        name: "Edit",
        exact: true,
      })
      .click();

    await expect(
      page.getByRole("heading", {
        name: "Edit Team",
        exact: true,
      })
    ).toBeVisible();

    const form = page.locator("form");

    await expect(
      form.getByLabel("Team Name", {
        exact: true,
      })
    ).toHaveValue(team.name);

    await expect(
      form.getByLabel("Tournament", {
        exact: true,
      })
    ).toBeDisabled();

    await expect(
      form.getByLabel("Tournament", {
        exact: true,
      })
    ).toHaveValue(tournament.name);

    await form
      .getByLabel("Team Name", {
        exact: true,
      })
      .fill(updatedName);

    await form
      .getByLabel("Short Name", {
        exact: true,
      })
      .fill("EUT");

    await form
      .getByRole("button", {
        name: "Save Changes",
        exact: true,
      })
      .click();

    await expect(
      page.getByText("Team updated successfully", {
        exact: true,
      })
    ).toBeVisible();

    await expect(
      teamRow(page, updatedName)
    ).toBeVisible();

    await expect(
      teamRow(page, team.name)
    ).toHaveCount(0);

    const saved = await getTeam(
      request,
      team._id
    );

    expect(saved.name).toBe(updatedName);
    expect(saved.shortName).toBe("EUT");

    expect(saved.tournament._id).toBe(
      tournament._id
    );
  });

  test("rejects invalid team name and short name", async ({
    page,
    request,
  }) => {
    const tournament =
      await createTestTournament(request);

    const form = await openCreateForm(page);

    const nameField = form.getByLabel(
      "Team Name",
      { exact: true }
    );

    const shortNameField = form.getByLabel(
      "Short Name",
      { exact: true }
    );

    const submitButton = form.getByRole(
      "button",
      {
        name: "Create Team",
        exact: true,
      }
    );

    await nameField.fill("AB");
    await shortNameField.fill("ABC");

    await form
      .getByLabel("Tournament", {
        exact: true,
      })
      .selectOption(tournament._id);

    await submitButton.click();

    await expect(
      form.getByRole("alert")
    ).toHaveText(
      "Team name must contain 3 to 100 characters."
    );

    const validName = uniqueName(
      "E2E Validation Team"
    );

    await nameField.fill(validName);
    await shortNameField.fill("A");

    await submitButton.click();

    await expect(
      form.getByRole("alert")
    ).toHaveText(
      "Short name must contain 2 to 8 characters."
    );

    const response = await request.get(
      "/api/teams"
    );

    expect(response.status()).toBe(200);

    const body = await response.json();

    expect(body.success).toBe(true);

    const invalidTeams = body.data.filter(
      (team) =>
        team.tournament?._id === tournament._id
    );

    expect(invalidTeams).toHaveLength(0);
  });

  test("supports deletion cancellation and confirmed deletion", async ({
    page,
    request,
  }) => {
    const tournament =
      await createTestTournament(request);

    const team = await createTestTeam(
      request,
      tournament._id,
      {
        name: uniqueName("E2E Delete Team"),
        shortName: "EDT",
      }
    );

    await page.goto(ADMIN_TEAMS_URL);

    const row = teamRow(page, team.name);

    await expect(row).toBeVisible();

    const deleteButton = row.getByRole(
      "button",
      {
        name: "Delete",
        exact: true,
      }
    );

    // Cancel deletion.
    page.once("dialog", (dialog) =>
      dialog.dismiss()
    );

    await deleteButton.click();

    await expect(row).toBeVisible();

    const existing = await getTeam(
      request,
      team._id
    );

    expect(existing._id).toBe(team._id);

    // Confirm deletion.
    page.once("dialog", (dialog) =>
      dialog.accept()
    );

    await deleteButton.click();

    await expect(
      page.getByText("Team deleted successfully", {
        exact: true,
      })
    ).toBeVisible();

    await expect(row).toHaveCount(0);

    const response = await request.get(
      `/api/teams/${team._id}`
    );

    expect(response.status()).toBe(404);

    await page.reload();

    await expect(
      page.getByRole("searchbox", {
        name: "Search teams",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      teamRow(page, team.name)
    ).toHaveCount(0);
  });

  test("prevents deleting a team with associated players", async ({
    page,
    request,
  }) => {
    const tournament =
      await createTestTournament(request);

    const team = await createTestTeam(
      request,
      tournament._id,
      {
        name: uniqueName("E2E Protected Team"),
        shortName: "EPT",
      }
    );

    const player = await createTestPlayer(
      request,
      team._id,
      {
        name: uniqueName("E2E Registered Player"),
        role: "ALL_ROUNDER",
      }
    );

    expect(player._id).toBeTruthy();

    await page.goto(ADMIN_TEAMS_URL);

    const row = teamRow(page, team.name);

    await expect(row).toBeVisible();

    page.once("dialog", (dialog) =>
      dialog.accept()
    );

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/teams/${team._id}` &&
          response.request().method() === "DELETE"
      ),

      row
        .getByRole("button", {
          name: "Delete",
          exact: true,
        })
        .click(),
    ]);

    expect(response.status()).toBe(409);

    await expect(
      page.getByRole("alert")
    ).toHaveText(
      "Team cannot be deleted while associated players or matches exist"
    );

    await expect(row).toBeVisible();

    const saved = await getTeam(
      request,
      team._id
    );

    expect(saved._id).toBe(team._id);
  });
});