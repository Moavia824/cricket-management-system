import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import {
  createTestTournament,
  createTestTeam,
  createTestMatch,
} from "./helpers/testData.js";

const ADMIN_MATCHES_URL = "/admin/matches";

const HOUR = 60 * 60 * 1000;

// Keep date-time input assertions independent
// of the machine's local time zone.
test.use({
  timezoneId: "UTC",
});

function uniqueName(prefix) {
  return `${prefix} ${randomUUID().slice(0, 8)}`;
}

function matchDateInput(tournament, hours = 24) {
  return new Date(
    new Date(tournament.startDate).getTime() +
      hours * HOUR
  )
    .toISOString()
    .slice(0, 16);
}

function matchRow(page, matchId) {
  return page
    .getByRole("table", {
      name: "Matches",
      exact: true,
    })
    .getByRole("row")
    .filter({
      has: page.locator(
        `a[href="/matches/${matchId}"]`
      ),
    });
}

async function createMatchContext(request) {
  const tournament =
    await createTestTournament(request);

  const teamA = await createTestTeam(
    request,
    tournament._id,
    {
      name: uniqueName("E2E Match Team A"),
      shortName: "MTA",
    }
  );

  const teamB = await createTestTeam(
    request,
    tournament._id,
    {
      name: uniqueName("E2E Match Team B"),
      shortName: "MTB",
    }
  );

  return {
    tournament,
    teamA,
    teamB,
  };
}

async function createScheduledMatch(request) {
  const context = await createMatchContext(
    request
  );

  const match = await createTestMatch(
    request,
    {
      tournamentId: context.tournament._id,
      teamAId: context.teamA._id,
      teamBId: context.teamB._id,

      matchDate: new Date(
        `${matchDateInput(context.tournament)}Z`
      ).toISOString(),
    }
  );

  return {
    ...context,
    match,
  };
}

async function openCreateForm(page) {
  await page.goto(ADMIN_MATCHES_URL);

  await page
    .getByRole("button", {
      name: "Schedule Match",
      exact: true,
    })
    .click();

  await expect(
    page.getByRole("heading", {
      name: "Schedule Match",
      exact: true,
    })
  ).toBeVisible();

  return page.locator("form");
}

async function getMatch(request, matchId) {
  const response = await request.get(
    `/api/matches/${matchId}`
  );

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);

  return body.data;
}

async function startTestMatch(request, context) {
  const response = await request.post(
    `/api/matches/${context.match._id}/start`,
    {
      data: {
        tossWinner: context.teamA._id,
        tossDecision: "BAT",
      },
    }
  );

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);
  expect(body.data.match.status).toBe("LIVE");
  expect(body.data.innings._id).toBeTruthy();

  return body.data;
}

test.describe("Admin Match Management", () => {
  test("schedules a match with valid tournament and participating teams", async ({
    page,
    request,
  }) => {
    const { tournament, teamA, teamB } =
      await createMatchContext(request);

    const date = matchDateInput(tournament);

    const form = await openCreateForm(page);

    await form
      .getByLabel("Tournament", {
        exact: true,
      })
      .selectOption(tournament._id);

    await form
      .getByLabel("Team A", {
        exact: true,
      })
      .selectOption(teamA._id);

    await form
      .getByLabel("Team B", {
        exact: true,
      })
      .selectOption(teamB._id);

    await form
      .getByLabel("Match Date and Time", {
        exact: true,
      })
      .fill(date);

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            "/api/matches" &&
          response.request().method() === "POST"
      ),

      form
        .getByRole("button", {
          name: "Schedule Match",
          exact: true,
        })
        .click(),
    ]);

    expect(response.status()).toBe(201);

    const body = await response.json();

    expect(body.success).toBe(true);
    expect(body.data._id).toBeTruthy();

    await expect(
      page.getByText(
        "Match scheduled successfully",
        { exact: true }
      )
    ).toBeVisible();

    const row = matchRow(
      page,
      body.data._id
    );

    await expect(row).toBeVisible();

    await expect(
      row.getByText(teamA.name, {
        exact: true,
      })
    ).toBeVisible();

    await expect(
      row.getByText(teamB.name, {
        exact: true,
      })
    ).toBeVisible();

    await expect(
      row.getByText("Scheduled", {
        exact: true,
      })
    ).toBeVisible();

    const saved = await getMatch(
      request,
      body.data._id
    );

    expect(saved.tournament._id).toBe(
      tournament._id
    );

    expect(saved.teamA._id).toBe(teamA._id);
    expect(saved.teamB._id).toBe(teamB._id);
    expect(saved.status).toBe("SCHEDULED");

    expect(saved.matchDate).toBe(
      new Date(`${date}Z`).toISOString()
    );

    await page.reload();

    await expect(
      matchRow(page, body.data._id)
    ).toBeVisible();
  });

  test("restricts teams to the selected tournament and prevents duplicate selection", async ({
    page,
    request,
  }) => {
    const contextA =
      await createMatchContext(request);

    const contextB =
      await createMatchContext(request);

    const emptyTournament =
      await createTestTournament(request);

    const form = await openCreateForm(page);

    const tournamentSelect =
      form.getByLabel("Tournament", {
        exact: true,
      });

    const teamASelect =
      form.getByLabel("Team A", {
        exact: true,
      });

    const teamBSelect =
      form.getByLabel("Team B", {
        exact: true,
      });

    const dateField = form.getByLabel(
      "Match Date and Time",
      { exact: true }
    );

    const submitButton = form.getByRole(
      "button",
      {
        name: "Schedule Match",
        exact: true,
      }
    );

    await expect(teamASelect).toBeDisabled();
    await expect(teamBSelect).toBeDisabled();

    // Select first tournament.
    await tournamentSelect.selectOption(
      contextA.tournament._id
    );

    await expect(teamASelect).toBeEnabled();
    await expect(teamBSelect).toBeEnabled();

    await expect(
      teamASelect.getByRole("option", {
        name: contextB.teamA.name,
        exact: true,
      })
    ).toHaveCount(0);

    await teamASelect.selectOption(
      contextA.teamA._id
    );

    // Team A must not be available in Team B.
    await expect(
      teamBSelect.getByRole("option", {
        name: contextA.teamA.name,
        exact: true,
      })
    ).toHaveCount(0);

    await teamBSelect.selectOption(
      contextA.teamB._id
    );

    // Team B must not be available in Team A.
    await expect(
      teamASelect.getByRole("option", {
        name: contextA.teamB.name,
        exact: true,
      })
    ).toHaveCount(0);

    await dateField.fill(
      matchDateInput(contextA.tournament)
    );

    // Changing tournament resets dependent fields.
    await tournamentSelect.selectOption(
      contextB.tournament._id
    );

    await expect(teamASelect).toHaveValue("");
    await expect(teamBSelect).toHaveValue("");
    await expect(dateField).toHaveValue("");

    await expect(
      teamASelect.getByRole("option", {
        name: contextB.teamA.name,
        exact: true,
      })
    ).toHaveCount(1);

    // Tournament without enough teams.
    await tournamentSelect.selectOption(
      emptyTournament._id
    );

    await expect(teamASelect).toBeDisabled();
    await expect(teamBSelect).toBeDisabled();
    await expect(submitButton).toBeDisabled();

    await expect(
      page.getByText(
        "At least two registered teams are required to schedule a match.",
        { exact: true }
      )
    ).toBeVisible();
  });

  test("rejects a match date outside tournament dates", async ({
    page,
    request,
  }) => {
    const { tournament, teamA, teamB } =
      await createMatchContext(request);

    const form = await openCreateForm(page);

    await form
      .getByLabel("Tournament", {
        exact: true,
      })
      .selectOption(tournament._id);

    await form
      .getByLabel("Team A", {
        exact: true,
      })
      .selectOption(teamA._id);

    await form
      .getByLabel("Team B", {
        exact: true,
      })
      .selectOption(teamB._id);

    const invalidDate = new Date(
      new Date(tournament.endDate).getTime() +
        48 * HOUR
    )
      .toISOString()
      .slice(0, 16);

    await form
      .getByLabel("Match Date and Time", {
        exact: true,
      })
      .fill(invalidDate);

    await form
      .getByRole("button", {
        name: "Schedule Match",
        exact: true,
      })
      .click();

    await expect(
      form.getByRole("alert")
    ).toHaveText(
      "Match date must be within tournament dates."
    );

    const response = await request.get(
      "/api/matches"
    );

    expect(response.status()).toBe(200);

    const body = await response.json();

    expect(body.success).toBe(true);

    const invalidMatches = body.data.filter(
      (match) =>
        match.tournament?._id === tournament._id
    );

    expect(invalidMatches).toHaveLength(0);
  });

  test("reschedules a match without changing tournament or participating teams", async ({
    page,
    request,
  }) => {
    const {
      tournament,
      teamA,
      teamB,
      match,
    } = await createScheduledMatch(request);

    const updatedDate = matchDateInput(
      tournament,
      36
    );

    await page.goto(ADMIN_MATCHES_URL);

    await matchRow(page, match._id)
      .getByRole("button", {
        name: "Edit",
        exact: true,
      })
      .click();

    await expect(
      page.getByRole("heading", {
        name: "Reschedule Match",
        exact: true,
      })
    ).toBeVisible();

    const form = page.locator("form");

    const tournamentField = form.getByLabel(
      "Tournament",
      { exact: true }
    );

    const teamAField = form.getByLabel(
      "Team A",
      { exact: true }
    );

    const teamBField = form.getByLabel(
      "Team B",
      { exact: true }
    );

    await expect(tournamentField).toBeDisabled();
    await expect(teamAField).toBeDisabled();
    await expect(teamBField).toBeDisabled();

    await expect(tournamentField).toHaveValue(
      tournament.name
    );

    await expect(teamAField).toHaveValue(
      teamA.name
    );

    await expect(teamBField).toHaveValue(
      teamB.name
    );

    const dateField = form.getByLabel(
      "Match Date and Time",
      { exact: true }
    );

    await expect(dateField).toHaveValue(
      match.matchDate.slice(0, 16)
    );

    await dateField.fill(updatedDate);

    await form
      .getByRole("button", {
        name: "Save Changes",
        exact: true,
      })
      .click();

    await expect(
      page.getByText(
        "Match updated successfully",
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      matchRow(page, match._id)
    ).toBeVisible();

    const saved = await getMatch(
      request,
      match._id
    );

    expect(saved.matchDate).toBe(
      new Date(`${updatedDate}Z`).toISOString()
    );

    expect(saved.tournament._id).toBe(
      tournament._id
    );

    expect(saved.teamA._id).toBe(teamA._id);
    expect(saved.teamB._id).toBe(teamB._id);
    expect(saved.status).toBe("SCHEDULED");
  });

  test("searches matches and filters by tournament and status", async ({
    page,
    request,
  }) => {
    const scheduled =
      await createScheduledMatch(request);

    const live =
      await createScheduledMatch(request);

    await startTestMatch(request, live);

    await page.goto(ADMIN_MATCHES_URL);

    const scheduledRow = matchRow(
      page,
      scheduled.match._id
    );

    const liveRow = matchRow(
      page,
      live.match._id
    );

    await expect(scheduledRow).toBeVisible();
    await expect(liveRow).toBeVisible();

    const search = page.getByRole(
      "searchbox",
      {
        name: "Search matches",
        exact: true,
      }
    );

    const tournamentFilter = page.getByLabel(
      "Filter matches by tournament"
    );

    const statusFilter = page.getByLabel(
      "Filter matches by status"
    );

    // Search by team name.
    await search.fill(scheduled.teamA.name);

    await expect(scheduledRow).toBeVisible();
    await expect(liveRow).toHaveCount(0);

    await search.fill("");

    // Search by tournament name.
    await search.fill(live.tournament.name);

    await expect(liveRow).toBeVisible();
    await expect(scheduledRow).toHaveCount(0);

    await search.fill("");

    // Filter by tournament.
    await tournamentFilter.selectOption(
      scheduled.tournament._id
    );

    await expect(scheduledRow).toBeVisible();
    await expect(liveRow).toHaveCount(0);

    await tournamentFilter.selectOption("ALL");

    // Filter by scheduled status.
    await statusFilter.selectOption(
      "SCHEDULED"
    );

    await expect(scheduledRow).toBeVisible();
    await expect(liveRow).toHaveCount(0);

    // Filter by live status.
    await statusFilter.selectOption("LIVE");

    await expect(liveRow).toBeVisible();
    await expect(scheduledRow).toHaveCount(0);

    // Reset filters.
    await page
      .getByRole("button", {
        name: "Reset Filters",
        exact: true,
      })
      .click();

    await expect(search).toHaveValue("");

    await expect(tournamentFilter).toHaveValue(
      "ALL"
    );

    await expect(statusFilter).toHaveValue(
      "ALL"
    );

    await expect(scheduledRow).toBeVisible();
    await expect(liveRow).toBeVisible();
  });

  test("supports cancellation and confirmed deletion of scheduled matches", async ({
    page,
    request,
  }) => {
    const { match } =
      await createScheduledMatch(request);

    await page.goto(ADMIN_MATCHES_URL);

    const row = matchRow(page, match._id);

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

    const existing = await getMatch(
      request,
      match._id
    );

    expect(existing._id).toBe(match._id);

    // Confirm deletion.
    page.once("dialog", (dialog) =>
      dialog.accept()
    );

    await deleteButton.click();

    await expect(
      page.getByText(
        "Match deleted successfully",
        { exact: true }
      )
    ).toBeVisible();

    await expect(row).toHaveCount(0);

    const response = await request.get(
      `/api/matches/${match._id}`
    );

    expect(response.status()).toBe(404);

    await page.reload();

    await expect(
      page.getByRole("searchbox", {
        name: "Search matches",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      matchRow(page, match._id)
    ).toHaveCount(0);
  });

  test("prevents editing and deleting live matches", async ({
    page,
    request,
  }) => {
    const context =
      await createScheduledMatch(request);

    await startTestMatch(request, context);

    await page.goto(ADMIN_MATCHES_URL);

    const row = matchRow(
      page,
      context.match._id
    );

    await expect(row).toBeVisible();

    await expect(
      row.getByText("Live", {
        exact: true,
      })
    ).toBeVisible();

    // Frontend restrictions.
    await expect(
      row.getByRole("button", {
        name: "Edit",
        exact: true,
      })
    ).toBeDisabled();

    await expect(
      row.getByRole("button", {
        name: "Delete",
        exact: true,
      })
    ).toBeDisabled();

    // Backend restrictions.
    const updateResponse = await request.put(
      `/api/matches/${context.match._id}`,
      {
        data: {
          matchDate: new Date(
            `${matchDateInput(context.tournament, 36)}Z`
          ).toISOString(),
        },
      }
    );

    expect(updateResponse.status()).toBe(409);

    const updateBody =
      await updateResponse.json();

    expect(updateBody.message).toBe(
      "Only scheduled matches can be modified"
    );

    const deleteResponse = await request.delete(
      `/api/matches/${context.match._id}`
    );

    expect(deleteResponse.status()).toBe(409);

    const deleteBody =
      await deleteResponse.json();

    expect(deleteBody.message).toBe(
      "Live or completed matches cannot be deleted"
    );

    const saved = await getMatch(
      request,
      context.match._id
    );

    expect(saved.status).toBe("LIVE");

    expect(saved.matchDate).toBe(
      context.match.matchDate
    );
  });

  test("prevents deleting a team participating in a scheduled match", async ({
    page,
    request,
  }) => {
    const { teamA, match } =
      await createScheduledMatch(request);

    await page.goto("/admin/teams");

    const row = page
      .getByRole("table", {
        name: "Teams",
        exact: true,
      })
      .getByRole("row")
      .filter({
        has: page.getByText(teamA.name, {
          exact: true,
        }),
      });

    await expect(row).toBeVisible();

    page.once("dialog", (dialog) =>
      dialog.accept()
    );

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/teams/${teamA._id}` &&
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

    const teamResponse = await request.get(
      `/api/teams/${teamA._id}`
    );

    expect(teamResponse.status()).toBe(200);

    const saved = await getMatch(
      request,
      match._id
    );

    expect(saved.teamA._id).toBe(teamA._id);
    expect(saved.status).toBe("SCHEDULED");
  });
});