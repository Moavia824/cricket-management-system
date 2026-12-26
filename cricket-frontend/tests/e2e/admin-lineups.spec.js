import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import {
  createTestTournament,
  createTestTeam,
  createTestPlayer,
  createTestMatch,
} from "./helpers/testData.js";

function uniqueName(prefix) {
  return `${prefix} ${randomUUID().slice(0, 8)}`;
}

async function createLineupContext(
  request,
  {
    countA = 11,
    countB = 11,
  } = {}
) {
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

  const maxPlayers = Math.max(
    countA,
    countB
  );

  for (
    let index = 1;
    index <= maxPlayers;
    index++
  ) {
    const [playerA, playerB] =
      await Promise.all([
        index <= countA
          ? createTestPlayer(
              request,
              teamA._id,
              {
                name: uniqueName(
                  `E2E A Player ${index}`
                ),
                role: "ALL_ROUNDER",
              }
            )
          : Promise.resolve(null),

        index <= countB
          ? createTestPlayer(
              request,
              teamB._id,
              {
                name: uniqueName(
                  `E2E B Player ${index}`
                ),
                role: "ALL_ROUNDER",
              }
            )
          : Promise.resolve(null),
      ]);

    if (playerA) {
      playersA.push(playerA);
    }

    if (playerB) {
      playersB.push(playerB);
    }
  }

  const matchDate = new Date(
    (new Date(tournament.startDate).getTime() +
      new Date(tournament.endDate).getTime()) /
      2
  ).toISOString();

  const match = await createTestMatch(
    request,
    {
      tournamentId: tournament._id,
      teamAId: teamA._id,
      teamBId: teamB._id,
      matchDate,
    }
  );

  return {
    tournament,
    teamA,
    teamB,
    playersA,
    playersB,
    match,
  };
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

function teamGroup(page, team) {
  return page.getByRole("group", {
    name: `${team.name} players`,
    exact: true,
  });
}

function playerCheckbox(group, player) {
  return group.getByRole("checkbox", {
    name: player.name,
  });
}

function teamProgress(page, team) {
  return page.getByRole("progressbar", {
    name: `${team.name} selection`,
    exact: true,
  });
}

function confirmButton(page) {
  return page.getByRole("button", {
    name: "Confirm Playing XI",
    exact: true,
  });
}

async function openLineupPage(page, context) {
  await page.goto(
    `/admin/matches/${context.match._id}/lineup`
  );

  await expect(
    page.getByRole("heading", {
      name: "Playing XI",
      exact: true,
    })
  ).toBeVisible();

  await expect(
    page.getByRole("heading", {
      name: `${context.teamA.name} vs ${context.teamB.name}`,
      exact: true,
    })
  ).toBeVisible();
}

async function selectPlayers(group, players) {
  for (const player of players) {
    await playerCheckbox(
      group,
      player
    ).check();
  }
}

function lineupPayload(context) {
  return {
    teamAPlayers: context.playersA
      .slice(0, 11)
      .map((player) => player._id),

    teamBPlayers: context.playersB
      .slice(0, 11)
      .map((player) => player._id),
  };
}

async function expectEmptyLineup(
  request,
  matchId
) {
  const saved = await getMatch(
    request,
    matchId
  );

  expect(saved.teamAPlayers).toHaveLength(0);
  expect(saved.teamBPlayers).toHaveLength(0);
}

test.describe("Admin Playing XI Management", () => {
  test.setTimeout(60000);

  test("prevents confirmation when a team has fewer than eleven registered players", async ({
    page,
    request,
  }) => {
    const context = await createLineupContext(
      request,
      {
        countA: 10,
        countB: 11,
      }
    );

    await openLineupPage(page, context);

    await expect(
      page.getByRole("alert")
    ).toHaveText(
      "At least 11 registered players are required."
    );

    const groupA = teamGroup(
      page,
      context.teamA
    );

    const groupB = teamGroup(
      page,
      context.teamB
    );

    await expect(
      groupA.getByRole("checkbox")
    ).toHaveCount(10);

    await expect(
      groupB.getByRole("checkbox")
    ).toHaveCount(11);

    await selectPlayers(
      groupA,
      context.playersA
    );

    await selectPlayers(
      groupB,
      context.playersB
    );

    await expect(
      page.getByText(
        "21/22 players selected",
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      confirmButton(page)
    ).toBeDisabled();

    await expectEmptyLineup(
      request,
      context.match._id
    );
  });

  test("enforces the eleven-player selection limit and clears selections", async ({
    page,
    request,
  }) => {
    const context = await createLineupContext(
      request,
      {
        countA: 12,
        countB: 12,
      }
    );

    await openLineupPage(page, context);

    const groupA = teamGroup(
      page,
      context.teamA
    );

    const groupB = teamGroup(
      page,
      context.teamB
    );

    await expect(
      confirmButton(page)
    ).toBeDisabled();

    // Select 11 of 12 registered players.
    await selectPlayers(
      groupA,
      context.playersA.slice(0, 11)
    );

    await expect(
      teamProgress(page, context.teamA)
    ).toHaveAttribute("value", "11");

    const reserveA = playerCheckbox(
      groupA,
      context.playersA[11]
    );

    await expect(reserveA).toBeDisabled();

    // Unselecting one player allows another.
    await playerCheckbox(
      groupA,
      context.playersA[0]
    ).uncheck();

    await expect(reserveA).toBeEnabled();

    await reserveA.check();

    await expect(
      teamProgress(page, context.teamA)
    ).toHaveAttribute("value", "11");

    // Confirm remains disabled until Team B
    // also has eleven selected players.
    await expect(
      confirmButton(page)
    ).toBeDisabled();

    await selectPlayers(
      groupB,
      context.playersB.slice(0, 11)
    );

    await expect(
      playerCheckbox(
        groupB,
        context.playersB[11]
      )
    ).toBeDisabled();

    await expect(
      page.getByText(
        "22/22 players selected",
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      confirmButton(page)
    ).toBeEnabled();

    // Clear both teams.
    await page
      .getByRole("button", {
        name: "Clear Selection",
        exact: true,
      })
      .click();

    await expect(
      page.getByText(
        "0/22 players selected",
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      groupA.locator("input:checked")
    ).toHaveCount(0);

    await expect(
      groupB.locator("input:checked")
    ).toHaveCount(0);

    await expect(reserveA).toBeEnabled();

    await expect(
      confirmButton(page)
    ).toBeDisabled();

    await expectEmptyLineup(
      request,
      context.match._id
    );
  });

  test("protects unsaved selections during refresh", async ({
    page,
    request,
  }) => {
    const context = await createLineupContext(
      request,
      {
        countA: 3,
        countB: 3,
      }
    );

    await openLineupPage(page, context);

    const groupA = teamGroup(
      page,
      context.teamA
    );

    const checkbox = playerCheckbox(
      groupA,
      context.playersA[0]
    );

    await checkbox.check();

    await expect(checkbox).toBeChecked();

    const refreshButton = page.getByRole(
      "button",
      {
        name: "Refresh",
        exact: true,
      }
    );

    // Cancel refresh and preserve selection.
    page.once("dialog", (dialog) =>
      dialog.dismiss()
    );

    await refreshButton.click();

    await expect(checkbox).toBeChecked();

    await expect(
      page.getByText(
        "1/22 players selected",
        { exact: true }
      )
    ).toBeVisible();

    // Confirm refresh and discard selection.
    page.once("dialog", (dialog) =>
      dialog.accept()
    );

    await refreshButton.click();

    await expect(
      page.getByText(
        "0/22 players selected",
        { exact: true }
      )
    ).toBeVisible();

    await expect(checkbox).not.toBeChecked();

    await expectEmptyLineup(
      request,
      context.match._id
    );
  });

  test("confirms both lineups, persists selections and locks further modification", async ({
    page,
    request,
  }) => {
    const context = await createLineupContext(
      request,
      {
        countA: 12,
        countB: 12,
      }
    );

    // Navigate through actual admin management.
    await page.goto("/admin/matches");

    const row = page
      .getByRole("table", {
        name: "Matches",
        exact: true,
      })
      .getByRole("row")
      .filter({
        has: page.locator(
          `a[href="/matches/${context.match._id}"]`
        ),
      });

    await row
      .getByRole("link", {
        name: "Set XI",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      new RegExp(
        `/admin/matches/${context.match._id}/lineup$`
      )
    );

    const groupA = teamGroup(
      page,
      context.teamA
    );

    const groupB = teamGroup(
      page,
      context.teamB
    );

    await selectPlayers(
      groupA,
      context.playersA.slice(0, 11)
    );

    await selectPlayers(
      groupB,
      context.playersB.slice(0, 11)
    );

    await expect(
      confirmButton(page)
    ).toBeEnabled();

    // Cancel confirmation.
    page.once("dialog", (dialog) =>
      dialog.dismiss()
    );

    await confirmButton(page).click();

    await expect(
      page.getByText(
        "22/22 players selected",
        { exact: true }
      )
    ).toBeVisible();

    await expectEmptyLineup(
      request,
      context.match._id
    );

    // Confirm and save both lineups.
    page.once("dialog", (dialog) =>
      dialog.accept()
    );

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/matches/${context.match._id}/lineup` &&
          response.request().method() === "PUT"
      ),

      confirmButton(page).click(),
    ]);

    expect(response.status()).toBe(200);

    const body = await response.json();

    expect(body.success).toBe(true);

    await expect(
      page.getByText(
        "Playing XI configured successfully",
        { exact: true }
      )
    ).toBeVisible();

    const lockedMessage = page.getByText(
      "Playing XI has already been configured. Saved lineups cannot be modified.",
      { exact: true }
    );

    await expect(lockedMessage).toBeVisible();

    await expect(
      page.getByRole("checkbox")
    ).toHaveCount(0);

    await expect(
      confirmButton(page)
    ).toHaveCount(0);

    const expected = lineupPayload(context);

    const saved = await getMatch(
      request,
      context.match._id
    );

    expect(saved.teamAPlayers).toEqual(
      expected.teamAPlayers
    );

    expect(saved.teamBPlayers).toEqual(
      expected.teamBPlayers
    );

    // Attempt to replace an existing player.
    const replacement = {
      ...expected,

      teamAPlayers: [
        context.playersA[11]._id,
        ...expected.teamAPlayers.slice(1),
      ],
    };

    const overwriteResponse =
      await request.put(
        `/api/matches/${context.match._id}/lineup`,
        { data: replacement }
      );

    expect(
      overwriteResponse.status()
    ).toBe(409);

    const overwriteBody =
      await overwriteResponse.json();

    expect(overwriteBody.message).toBe(
      "Playing XI has already been configured"
    );

    const unchanged = await getMatch(
      request,
      context.match._id
    );

    expect(unchanged.teamAPlayers).toEqual(
      expected.teamAPlayers
    );

    expect(unchanged.teamBPlayers).toEqual(
      expected.teamBPlayers
    );

    // Verify persisted read-only UI.
    await page.reload();

    await expect(lockedMessage).toBeVisible();

    for (const player of [
      ...context.playersA.slice(0, 11),
      ...context.playersB.slice(0, 11),
    ]) {
      await expect(
        page.getByText(player.name, {
          exact: true,
        })
      ).toBeVisible();
    }

    await expect(
      page.getByText(
        context.playersA[11].name,
        { exact: true }
      )
    ).toHaveCount(0);

    await expect(
      page.getByText(
        context.playersB[11].name,
        { exact: true }
      )
    ).toHaveCount(0);

    await page
      .getByRole("link", {
        name: "All Matches",
        exact: true,
      })
      .click();

    await expect(
      row.getByRole("link", {
        name: "View XI",
        exact: true,
      })
    ).toBeVisible();
  });

  test("rejects invalid, duplicate, inactive and wrong-team players through the backend", async ({
    request,
  }) => {
    const context = await createLineupContext(
      request,
      {
        countA: 12,
        countB: 12,
      }
    );

    const validPayload =
      lineupPayload(context);

    const endpoint =
      `/api/matches/${context.match._id}/lineup`;

    // Case 1: Insufficient players.
    const incompleteResponse =
      await request.put(endpoint, {
        data: {
          ...validPayload,

          teamAPlayers:
            validPayload.teamAPlayers.slice(
              0,
              10
            ),
        },
      });

    expect(
      incompleteResponse.status()
    ).toBe(400);

    expect(
      (await incompleteResponse.json()).message
    ).toBe(
      "Each team must contain exactly 11 players"
    );

    // Case 2: Duplicate players.
    const duplicateResponse =
      await request.put(endpoint, {
        data: {
          ...validPayload,

          teamAPlayers: [
            validPayload.teamAPlayers[1],
            ...validPayload.teamAPlayers.slice(
              1
            ),
          ],
        },
      });

    expect(
      duplicateResponse.status()
    ).toBe(400);

    expect(
      (await duplicateResponse.json()).message
    ).toBe(
      "Duplicate players are not allowed"
    );

    // Case 3: Invalid ObjectId.
    const invalidIdResponse =
      await request.put(endpoint, {
        data: {
          ...validPayload,

          teamAPlayers: [
            "invalid-player-id",
            ...validPayload.teamAPlayers.slice(
              1
            ),
          ],
        },
      });

    expect(
      invalidIdResponse.status()
    ).toBe(400);

    expect(
      (await invalidIdResponse.json()).message
    ).toBe(
      "Invalid player IDs found"
    );

    // Case 4: Player belonging to the wrong team.
    const wrongTeamResponse =
      await request.put(endpoint, {
        data: {
          ...validPayload,

          teamAPlayers: [
            context.playersB[11]._id,
            ...validPayload.teamAPlayers.slice(
              1
            ),
          ],
        },
      });

    expect(
      wrongTeamResponse.status()
    ).toBe(400);

    expect(
      (await wrongTeamResponse.json()).message
    ).toBe(
      "One or more players are inactive, missing, or belong to the wrong team"
    );

    // Case 5: Soft-deleted player.
    const inactivePlayer =
      context.playersA[0];

    const deleteResponse =
      await request.delete(
        `/api/players/${inactivePlayer._id}`
      );

    expect(deleteResponse.status()).toBe(200);

    const inactiveResponse =
      await request.put(endpoint, {
        data: validPayload,
      });

    expect(
      inactiveResponse.status()
    ).toBe(400);

    expect(
      (await inactiveResponse.json()).message
    ).toBe(
      "One or more players are inactive, missing, or belong to the wrong team"
    );

    // None of the invalid requests should
    // partially save either lineup.
    await expectEmptyLineup(
      request,
      context.match._id
    );
  });

  test("prevents configuring lineups for abandoned matches", async ({
    page,
    request,
  }) => {
    const context = await createLineupContext(
      request
    );

    const abandonResponse =
      await request.post(
        `/api/matches/${context.match._id}/abandon`,
        {
          data: {
            reason: "E2E lineup restriction test",
          },
        }
      );

    expect(
      abandonResponse.status()
    ).toBe(200);

    const abandoned = await getMatch(
      request,
      context.match._id
    );

    expect(abandoned.status).toBe(
      "ABANDONED"
    );

    await openLineupPage(page, context);

    await expect(
      page.getByText("Abandoned", {
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByText(
        "Lineups cannot be configured for a match with this status.",
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      page.getByRole("checkbox")
    ).toHaveCount(0);

    await expect(
      confirmButton(page)
    ).toHaveCount(0);

    const response = await request.put(
      `/api/matches/${context.match._id}/lineup`,
      {
        data: lineupPayload(context),
      }
    );

    expect(response.status()).toBe(409);

    const body = await response.json();

    expect(body.message).toBe(
      "Lineups cannot be configured for this match"
    );

    await expectEmptyLineup(
      request,
      context.match._id
    );
  });
});