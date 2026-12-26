import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import {
  createTestTournament,
  createTestTeam,
  createTestPlayer,
  createTestMatch,
} from "./helpers/testData.js";

const ADMIN_PLAYERS_URL = "/admin/players";

function uniqueName(prefix) {
  return `${prefix} ${randomUUID().slice(0, 8)}`;
}

function playerRow(page, name) {
  return page
    .getByRole("table", {
      name: "Players",
      exact: true,
    })
    .getByRole("row")
    .filter({
      has: page.getByRole("rowheader", {
        name,
        exact: true,
      }),
    });
}

async function createPlayerContext(request) {
  const tournament =
    await createTestTournament(request);

  const team = await createTestTeam(
    request,
    tournament._id,
    {
      name: uniqueName("E2E Player Team"),
      shortName: "EPT",
    }
  );

  return { tournament, team };
}

async function openCreateForm(page) {
  await page.goto(ADMIN_PLAYERS_URL);

  await page
    .getByRole("button", {
      name: "Create Player",
      exact: true,
    })
    .click();

  await expect(
    page.getByRole("heading", {
      name: "Create Player",
      exact: true,
    })
  ).toBeVisible();

  return page.locator("form");
}

async function getPlayer(request, playerId) {
  const response = await request.get(
    `/api/players/${playerId}`
  );

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);

  return body.data;
}

test.describe("Admin Player Management", () => {
  test("creates a player with correct team and tournament association", async ({
    page,
    request,
  }) => {
    const { tournament, team } =
      await createPlayerContext(request);

    const name = uniqueName("E2E Create Player");

    const form = await openCreateForm(page);

    await form
      .getByLabel("Player Name", {
        exact: true,
      })
      .fill(name);

    await form
      .getByLabel("Player Role", {
        exact: true,
      })
      .selectOption("ALL_ROUNDER");

    await form
      .getByLabel("Tournament", {
        exact: true,
      })
      .selectOption(tournament._id);

    await form
      .getByLabel("Team", {
        exact: true,
      })
      .selectOption(team._id);

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            "/api/players" &&
          response.request().method() === "POST"
      ),

      form
        .getByRole("button", {
          name: "Create Player",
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
        "Player created successfully",
        { exact: true }
      )
    ).toBeVisible();

    const row = playerRow(page, name);

    await expect(row).toBeVisible();

    await expect(
      row.getByRole("cell", {
        name: "All-Rounder",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      row.getByRole("link", {
        name: team.name,
        exact: true,
      })
    ).toBeVisible();

    await expect(
      row.getByRole("link", {
        name: tournament.name,
        exact: true,
      })
    ).toBeVisible();

    const saved = await getPlayer(
      request,
      body.data._id
    );

    expect(saved.name).toBe(name);
    expect(saved.role).toBe("ALL_ROUNDER");
    expect(saved.team._id).toBe(team._id);

    expect(saved.team.tournament._id).toBe(
      tournament._id
    );

    await page.reload();

    await expect(
      playerRow(page, name)
    ).toBeVisible();
  });

  test("updates available teams when tournament selection changes", async ({
    page,
    request,
  }) => {
    const contextA =
      await createPlayerContext(request);

    const contextB =
      await createPlayerContext(request);

    const emptyTournament =
      await createTestTournament(request);

    const form = await openCreateForm(page);

    const tournamentSelect = form.getByLabel(
      "Tournament",
      { exact: true }
    );

    const teamSelect = form.getByLabel(
      "Team",
      { exact: true }
    );

    const submitButton = form.getByRole(
      "button",
      {
        name: "Create Player",
        exact: true,
      }
    );

    // No tournament selected initially.
    await expect(teamSelect).toBeDisabled();
    await expect(submitButton).toBeDisabled();

    // Select first tournament.
    await tournamentSelect.selectOption(
      contextA.tournament._id
    );

    await expect(teamSelect).toBeEnabled();

    await expect(
      teamSelect.locator("option")
    ).toHaveCount(2);

    await teamSelect.selectOption(
      contextA.team._id
    );

    await expect(teamSelect).toHaveValue(
      contextA.team._id
    );

    // Changing tournament must reset the team.
    await tournamentSelect.selectOption(
      contextB.tournament._id
    );

    await expect(teamSelect).toHaveValue("");

    await expect(
      teamSelect.getByRole("option", {
        name: contextA.team.name,
        exact: true,
      })
    ).toHaveCount(0);

    await expect(
      teamSelect.getByRole("option", {
        name: contextB.team.name,
        exact: true,
      })
    ).toHaveCount(1);

    await teamSelect.selectOption(
      contextB.team._id
    );

    await expect(teamSelect).toHaveValue(
      contextB.team._id
    );

    // Tournament without teams.
    await tournamentSelect.selectOption(
      emptyTournament._id
    );

    await expect(teamSelect).toBeDisabled();
    await expect(submitButton).toBeDisabled();

    await expect(
      page.getByText(
        "No teams are registered in this tournament. Create a team before adding players.",
        { exact: true }
      )
    ).toBeVisible();
  });

  test("searches players and filters by tournament, team and role", async ({
    page,
    request,
  }) => {
    const contextA =
      await createPlayerContext(request);

    const contextB =
      await createPlayerContext(request);

    const playerA = await createTestPlayer(
      request,
      contextA.team._id,
      {
        name: uniqueName("E2E Batsman"),
        role: "BATSMAN",
      }
    );

    const playerB = await createTestPlayer(
      request,
      contextB.team._id,
      {
        name: uniqueName("E2E Bowler"),
        role: "BOWLER",
      }
    );

    await page.goto(ADMIN_PLAYERS_URL);

    const rowA = playerRow(page, playerA.name);
    const rowB = playerRow(page, playerB.name);

    await expect(rowA).toBeVisible();
    await expect(rowB).toBeVisible();

    const search = page.getByRole("searchbox", {
      name: "Search players",
      exact: true,
    });

    const tournamentFilter = page.getByLabel(
      "Filter by tournament"
    );

    const teamFilter = page.getByLabel(
      "Filter by team"
    );

    const roleFilter = page.getByLabel(
      "Filter by player role"
    );

    // Search by player name.
    await search.fill(playerA.name);

    await expect(rowA).toBeVisible();
    await expect(rowB).toHaveCount(0);

    await search.fill("");

    // Filter by role.
    await roleFilter.selectOption("BOWLER");

    await expect(rowB).toBeVisible();
    await expect(rowA).toHaveCount(0);

    await roleFilter.selectOption("ALL");

    // Filter by tournament.
    await tournamentFilter.selectOption(
      contextA.tournament._id
    );

    await expect(rowA).toBeVisible();
    await expect(rowB).toHaveCount(0);

    // Filter by team.
    await teamFilter.selectOption(
      contextA.team._id
    );

    await expect(rowA).toBeVisible();

    // Changing tournament resets team filter.
    await tournamentFilter.selectOption(
      contextB.tournament._id
    );

    await expect(teamFilter).toHaveValue("ALL");

    await expect(rowB).toBeVisible();
    await expect(rowA).toHaveCount(0);

    // Reset all filters.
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
    await expect(teamFilter).toHaveValue("ALL");
    await expect(roleFilter).toHaveValue("ALL");

    await expect(rowA).toBeVisible();
    await expect(rowB).toBeVisible();
  });

  test("updates player information without changing team association", async ({
    page,
    request,
  }) => {
    const { tournament, team } =
      await createPlayerContext(request);

    const player = await createTestPlayer(
      request,
      team._id,
      {
        name: uniqueName("E2E Original Player"),
        role: "BATSMAN",
      }
    );

    const updatedName = uniqueName(
      "E2E Updated Player"
    );

    await page.goto(ADMIN_PLAYERS_URL);

    await playerRow(page, player.name)
      .getByRole("button", {
        name: "Edit",
        exact: true,
      })
      .click();

    await expect(
      page.getByRole("heading", {
        name: "Edit Player",
        exact: true,
      })
    ).toBeVisible();

    const form = page.locator("form");

    await expect(
      form.getByLabel("Player Name", {
        exact: true,
      })
    ).toHaveValue(player.name);

    await expect(
      form.getByLabel("Team", {
        exact: true,
      })
    ).toBeDisabled();

    await expect(
      form.getByLabel("Team", {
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
      .getByLabel("Player Name", {
        exact: true,
      })
      .fill(updatedName);

    await form
      .getByLabel("Player Role", {
        exact: true,
      })
      .selectOption("WICKET_KEEPER");

    await form
      .getByRole("button", {
        name: "Save Changes",
        exact: true,
      })
      .click();

    await expect(
      page.getByText(
        "Player updated successfully",
        { exact: true }
      )
    ).toBeVisible();

    const row = playerRow(page, updatedName);

    await expect(row).toBeVisible();

    await expect(
      row.getByRole("cell", {
        name: "Wicket Keeper",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      playerRow(page, player.name)
    ).toHaveCount(0);

    const saved = await getPlayer(
      request,
      player._id
    );

    expect(saved.name).toBe(updatedName);
    expect(saved.role).toBe("WICKET_KEEPER");
    expect(saved.team._id).toBe(team._id);

    expect(saved.team.tournament._id).toBe(
      tournament._id
    );
  });

  test("rejects an invalid player name", async ({
    page,
    request,
  }) => {
    const { tournament, team } =
      await createPlayerContext(request);

    const form = await openCreateForm(page);

    await form
      .getByLabel("Player Name", {
        exact: true,
      })
      .fill("AB");

    await form
      .getByLabel("Player Role", {
        exact: true,
      })
      .selectOption("BATSMAN");

    await form
      .getByLabel("Tournament", {
        exact: true,
      })
      .selectOption(tournament._id);

    await form
      .getByLabel("Team", {
        exact: true,
      })
      .selectOption(team._id);

    await form
      .getByRole("button", {
        name: "Create Player",
        exact: true,
      })
      .click();

    await expect(
      form.getByRole("alert")
    ).toHaveText(
      "Player name must contain 3 to 100 characters."
    );

    const response = await request.get(
      "/api/players"
    );

    expect(response.status()).toBe(200);

    const body = await response.json();

    expect(body.success).toBe(true);

    const invalidPlayers = body.data.filter(
      (player) => player.team?._id === team._id
    );

    expect(invalidPlayers).toHaveLength(0);
  });

  test("supports deletion cancellation and confirmed deletion", async ({
    page,
    request,
  }) => {
    const { team } =
      await createPlayerContext(request);

    const player = await createTestPlayer(
      request,
      team._id,
      {
        name: uniqueName("E2E Delete Player"),
      }
    );

    await page.goto(ADMIN_PLAYERS_URL);

    const row = playerRow(page, player.name);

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

    const existing = await getPlayer(
      request,
      player._id
    );

    expect(existing._id).toBe(player._id);

    // Confirm deletion.
    page.once("dialog", (dialog) =>
      dialog.accept()
    );

    await deleteButton.click();

    await expect(
      page.getByText(
        "Player deleted successfully",
        { exact: true }
      )
    ).toBeVisible();

    await expect(row).toHaveCount(0);

    const response = await request.get(
      `/api/players/${player._id}`
    );

    expect(response.status()).toBe(404);

    await page.reload();

    await expect(
      page.getByRole("searchbox", {
        name: "Search players",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      playerRow(page, player.name)
    ).toHaveCount(0);
  });

  test("prevents deleting a player registered in a match lineup", async ({
    page,
    request,
  }) => {
    test.setTimeout(60000);

    const tournament =
      await createTestTournament(request);

    const teamA = await createTestTeam(
      request,
      tournament._id,
      {
        name: uniqueName("E2E Lineup Team A"),
        shortName: "LTA",
      }
    );

    const teamB = await createTestTeam(
      request,
      tournament._id,
      {
        name: uniqueName("E2E Lineup Team B"),
        shortName: "LTB",
      }
    );

    const playersA = [];
    const playersB = [];

    // Create 11 eligible players for each team.
    for (let index = 1; index <= 11; index++) {
      const [playerA, playerB] =
        await Promise.all([
          createTestPlayer(request, teamA._id, {
            name: uniqueName(
              `E2E A Player ${index}`
            ),
            role: "ALL_ROUNDER",
          }),

          createTestPlayer(request, teamB._id, {
            name: uniqueName(
              `E2E B Player ${index}`
            ),
            role: "ALL_ROUNDER",
          }),
        ]);

      playersA.push(playerA);
      playersB.push(playerB);
    }

    const match = await createTestMatch(
      request,
      {
        tournamentId: tournament._id,
        teamAId: teamA._id,
        teamBId: teamB._id,
        matchDate: new Date(
          (new Date(tournament.startDate).getTime() +
            new Date(tournament.endDate).getTime()) /
            2
        ).toISOString(),
      }
    );

    // Configure the actual match lineup.
    const lineupResponse = await request.put(
      `/api/matches/${match._id}/lineup`,
      {
        data: {
          teamAPlayers: playersA.map(
            (player) => player._id
          ),

          teamBPlayers: playersB.map(
            (player) => player._id
          ),
        },
      }
    );

    expect(lineupResponse.status()).toBe(200);

    const lineupBody =
      await lineupResponse.json();

    expect(lineupBody.success).toBe(true);

    expect(
      lineupBody.data.teamAPlayers
    ).toHaveLength(11);

    expect(
      lineupBody.data.teamBPlayers
    ).toHaveLength(11);

    const protectedPlayer = playersA[0];

    await page.goto(ADMIN_PLAYERS_URL);

    const row = playerRow(
      page,
      protectedPlayer.name
    );

    await expect(row).toBeVisible();

    page.once("dialog", (dialog) =>
      dialog.accept()
    );

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/players/${protectedPlayer._id}` &&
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
      "Player cannot be deleted because they are part of a match lineup"
    );

    await expect(row).toBeVisible();

    const saved = await getPlayer(
      request,
      protectedPlayer._id
    );

    expect(saved._id).toBe(
      protectedPlayer._id
    );
  });
});