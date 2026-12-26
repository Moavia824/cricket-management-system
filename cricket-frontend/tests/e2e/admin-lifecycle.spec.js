import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import {
  createTestTournament,
  createTestTeam,
  createTestMatch,
} from "./helpers/testData.js";

function uniqueName(prefix) {
  return `${prefix} ${randomUUID().slice(0, 8)}`;
}

async function createLifecycleContext(request) {
  const tournament =
    await createTestTournament(request);

  const teamA = await createTestTeam(
    request,
    tournament._id,
    {
      name: uniqueName("E2E Lifecycle Team A"),
      shortName: "LTA",
    }
  );

  const teamB = await createTestTeam(
    request,
    tournament._id,
    {
      name: uniqueName("E2E Lifecycle Team B"),
      shortName: "LTB",
    }
  );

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
    match,
    matchDate,
  };
}

async function getResource(request, endpoint) {
  const response = await request.get(endpoint);

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);

  return body.data;
}

async function getMatch(request, matchId) {
  return getResource(
    request,
    `/api/matches/${matchId}`
  );
}

async function getTournament(
  request,
  tournamentId
) {
  return getResource(
    request,
    `/api/tournaments/${tournamentId}`
  );
}

async function startTestMatch(
  request,
  context
) {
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

async function abandonTestMatch(
  request,
  matchId,
  reason
) {
  const response = await request.post(
    `/api/matches/${matchId}/abandon`,
    {
      data: { reason },
    }
  );

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);

  expect(body.data.match.status).toBe(
    "ABANDONED"
  );

  return body.data;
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

function tournamentRow(page, name) {
  return page
    .getByRole("table", {
      name: "Tournaments",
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

async function openAbandonForm(
  page,
  matchId
) {
  await page.goto("/admin/matches");

  await matchRow(page, matchId)
    .getByRole("button", {
      name: "Abandon",
      exact: true,
    })
    .click();

  await expect(
    page.getByRole("heading", {
      name: "Abandon Match",
      exact: true,
    })
  ).toBeVisible();

  return page.locator("form");
}

test.describe("Admin Lifecycle Operations", () => {
  test("abandons a scheduled match with reason validation and confirmation", async ({
    page,
    request,
  }) => {
    const context =
      await createLifecycleContext(request);

    const reason = "Abandoned due to heavy rain";

    const form = await openAbandonForm(
      page,
      context.match._id
    );

    const reasonField = form.getByLabel(
      "Reason for Abandonment",
      { exact: true }
    );

    const confirmButton = form.getByRole(
      "button",
      {
        name: "Confirm Abandonment",
        exact: true,
      }
    );

    // Empty reason is not permitted.
    await expect(
      confirmButton
    ).toBeDisabled();

    await reasonField.fill("   ");

    await expect(
      confirmButton
    ).toBeDisabled();

    // Backend must reject empty reasons too.
    const invalidResponse =
      await request.post(
        `/api/matches/${context.match._id}/abandon`,
        {
          data: {
            reason: "   ",
          },
        }
      );

    expect(
      invalidResponse.status()
    ).toBe(400);

    expect(
      (await invalidResponse.json()).message
    ).toBe(
      "Abandonment reason must contain 1 to 200 characters"
    );

    // Enter a valid reason.
    await reasonField.fill(reason);

    await expect(
      confirmButton
    ).toBeEnabled();

    // Cancel confirmation.
    page.once("dialog", (dialog) =>
      dialog.dismiss()
    );

    await confirmButton.click();

    await expect(reasonField).toHaveValue(
      reason
    );

    const unchanged = await getMatch(
      request,
      context.match._id
    );

    expect(unchanged.status).toBe(
      "SCHEDULED"
    );

    // Confirm abandonment.
    page.once("dialog", (dialog) =>
      dialog.accept()
    );

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/matches/${context.match._id}/abandon` &&
          response.request().method() === "POST"
      ),

      confirmButton.click(),
    ]);

    expect(response.status()).toBe(200);

    const body = await response.json();

    expect(body.success).toBe(true);

    expect(
      body.data.inningsAbandoned
    ).toBe(0);

    await expect(
      page.getByText(
        "Match abandoned successfully",
        { exact: true }
      )
    ).toBeVisible();

    const row = matchRow(
      page,
      context.match._id
    );

    await expect(
      row.getByText("Abandoned", {
        exact: true,
      })
    ).toBeVisible();

    await expect(
      row.getByText(reason, {
        exact: true,
      })
    ).toBeVisible();

    await expect(
      row.getByRole("button", {
        name: "Edit",
        exact: true,
      })
    ).toBeDisabled();

    await expect(
      row.getByRole("button", {
        name: "Abandon",
        exact: true,
      })
    ).toHaveCount(0);

    const saved = await getMatch(
      request,
      context.match._id
    );

    expect(saved.status).toBe("ABANDONED");
    expect(saved.abandonReason).toBe(reason);
    expect(saved.abandonedAt).toBeTruthy();
    expect(saved.result).toBeNull();

    // Abandonment cannot be repeated.
    const repeatResponse =
      await request.post(
        `/api/matches/${context.match._id}/abandon`,
        {
          data: {
            reason: "Second abandonment",
          },
        }
      );

    expect(
      repeatResponse.status()
    ).toBe(409);
  });

  test("abandons a live match and stops its active innings", async ({
    page,
    request,
  }) => {
    const context =
      await createLifecycleContext(request);

    const started = await startTestMatch(
      request,
      context
    );

    const inningsId = started.innings._id;

    const originalInnings = await getResource(
      request,
      `/api/innings/${inningsId}`
    );

    expect(originalInnings.status).toBe(
      "IN_PROGRESS"
    );

    const form = await openAbandonForm(
      page,
      context.match._id
    );

    const reason =
      "Match interrupted by heavy rain";

    await form
      .getByLabel("Reason for Abandonment", {
        exact: true,
      })
      .fill(reason);

    page.once("dialog", (dialog) =>
      dialog.accept()
    );

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/matches/${context.match._id}/abandon` &&
          response.request().method() === "POST"
      ),

      form
        .getByRole("button", {
          name: "Confirm Abandonment",
          exact: true,
        })
        .click(),
    ]);

    expect(response.status()).toBe(200);

    const body = await response.json();

    expect(body.success).toBe(true);

    expect(
      body.data.inningsAbandoned
    ).toBe(1);

    await expect(
      page.getByText(
        "Match abandoned successfully",
        { exact: true }
      )
    ).toBeVisible();

    const savedMatch = await getMatch(
      request,
      context.match._id
    );

    expect(savedMatch.status).toBe(
      "ABANDONED"
    );

    expect(savedMatch.result).toBeNull();

    const savedInnings = await getResource(
      request,
      `/api/innings/${inningsId}`
    );

    expect(savedInnings.status).toBe(
      "ABANDONED"
    );

    expect(savedInnings.remainingBalls).toBe(0);

    // An abandoned match cannot be restarted.
    const restartResponse =
      await request.post(
        `/api/matches/${context.match._id}/start`,
        {
          data: {
            tossWinner: context.teamA._id,
            tossDecision: "BAT",
          },
        }
      );

    expect(
      restartResponse.status()
    ).toBe(409);

    await page.reload();

    await expect(
      matchRow(page, context.match._id)
        .getByText("Abandoned", {
          exact: true,
        })
    ).toBeVisible();
  });

  test("prevents completing an upcoming tournament", async ({
    page,
    request,
  }) => {
    const tournament =
      await createTestTournament(request);

    await page.goto("/admin/tournaments");

    const row = tournamentRow(
      page,
      tournament.name
    );

    await expect(row).toBeVisible();

    await expect(
      row.getByText("Upcoming", {
        exact: true,
      })
    ).toBeVisible();

    await expect(
      row.getByRole("button", {
        name: "Complete",
        exact: true,
      })
    ).toHaveCount(0);

    // Verify backend restriction.
    const response = await request.post(
      `/api/tournaments/${tournament._id}/complete`
    );

    expect(response.status()).toBe(409);

    const body = await response.json();

    expect(body.message).toBe(
      "Only live tournaments can be completed"
    );

    const saved = await getTournament(
      request,
      tournament._id
    );

    expect(saved.status).toBe("UPCOMING");
  });

  test("prevents completing a live tournament with unfinished matches", async ({
    page,
    request,
  }) => {
    const context =
      await createLifecycleContext(request);

    // First match becomes live.
    await startTestMatch(request, context);

    // Second match remains scheduled.
    const secondMatch = await createTestMatch(
      request,
      {
        tournamentId: context.tournament._id,
        teamAId: context.teamB._id,
        teamBId: context.teamA._id,

        matchDate: new Date(
          new Date(context.matchDate).getTime() +
            60 * 60 * 1000
        ).toISOString(),
      }
    );

    expect(secondMatch.status).toBe(
      "SCHEDULED"
    );

    await page.goto("/admin/tournaments");

    const row = tournamentRow(
      page,
      context.tournament.name
    );

    await expect(
      row.getByText("Live", {
        exact: true,
      })
    ).toBeVisible();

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

    page.once("dialog", (dialog) =>
      dialog.accept()
    );

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/tournaments/${context.tournament._id}/complete` &&
          response.request().method() === "POST"
      ),

      row
        .getByRole("button", {
          name: "Complete",
          exact: true,
        })
        .click(),
    ]);

    expect(response.status()).toBe(409);

    const body = await response.json();

    expect(body.unfinishedMatches).toBe(2);

    await expect(
      page.getByRole("alert")
    ).toHaveText(
      "Tournament has unfinished matches. Unfinished matches: 2."
    );

    const saved = await getTournament(
      request,
      context.tournament._id
    );

    expect(saved.status).toBe("LIVE");
  });

  test("completes a tournament when all matches have ended and enforces lifecycle restrictions", async ({
    page,
    request,
  }) => {
    const context =
      await createLifecycleContext(request);

    // Starting a match transitions the
    // tournament from UPCOMING to LIVE.
    await startTestMatch(request, context);

    const secondMatch = await createTestMatch(
      request,
      {
        tournamentId: context.tournament._id,
        teamAId: context.teamB._id,
        teamBId: context.teamA._id,

        matchDate: new Date(
          new Date(context.matchDate).getTime() +
            60 * 60 * 1000
        ).toISOString(),
      }
    );

    // Both matches become terminal.
    await abandonTestMatch(
      request,
      context.match._id,
      "First match abandoned due to rain"
    );

    await abandonTestMatch(
      request,
      secondMatch._id,
      "Second match abandoned due to rain"
    );

    await page.goto("/admin/tournaments");

    const row = tournamentRow(
      page,
      context.tournament.name
    );

    const completeButton = row.getByRole(
      "button",
      {
        name: "Complete",
        exact: true,
      }
    );

    await expect(
      completeButton
    ).toBeEnabled();

    // Cancel tournament completion.
    page.once("dialog", (dialog) =>
      dialog.dismiss()
    );

    await completeButton.click();

    const unchanged = await getTournament(
      request,
      context.tournament._id
    );

    expect(unchanged.status).toBe("LIVE");

    // Confirm tournament completion.
    page.once("dialog", (dialog) =>
      dialog.accept()
    );

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/tournaments/${context.tournament._id}/complete` &&
          response.request().method() === "POST"
      ),

      completeButton.click(),
    ]);

    expect(response.status()).toBe(200);

    await expect(
      page.getByText(
        "Tournament completed successfully",
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      row.getByText("Completed", {
        exact: true,
      })
    ).toBeVisible();

    await expect(
      completeButton
    ).toHaveCount(0);

    await expect(
      row.getByRole("button", {
        name: "Edit",
        exact: true,
      })
    ).toBeDisabled();

    const saved = await getTournament(
      request,
      context.tournament._id
    );

    expect(saved.status).toBe("COMPLETED");
    expect(saved.completedAt).toBeTruthy();

    // Completed tournaments cannot be edited.
    const updateResponse =
      await request.put(
        `/api/tournaments/${context.tournament._id}`,
        {
          data: {
            name: "Unauthorized lifecycle update",
          },
        }
      );

    expect(
      updateResponse.status()
    ).toBe(409);

    // New matches cannot be scheduled.
    const scheduleResponse =
      await request.post(
        "/api/matches",
        {
          data: {
            tournament:
              context.tournament._id,

            teamA: context.teamA._id,
            teamB: context.teamB._id,

            matchDate: context.matchDate,
          },
        }
      );

    expect(
      scheduleResponse.status()
    ).toBe(409);

    expect(
      (await scheduleResponse.json()).message
    ).toBe(
      "Matches cannot be scheduled in this tournament"
    );

    // Tournament completion cannot be repeated.
    const repeatResponse =
      await request.post(
        `/api/tournaments/${context.tournament._id}/complete`
      );

    expect(
      repeatResponse.status()
    ).toBe(409);

    await page.reload();

    await expect(
      tournamentRow(
        page,
        context.tournament.name
      ).getByText("Completed", {
        exact: true,
      })
    ).toBeVisible();
  });

  test("deletes an abandoned match only after confirmation", async ({
    page,
    request,
  }) => {
    const context =
      await createLifecycleContext(request);

    await abandonTestMatch(
      request,
      context.match._id,
      "E2E abandoned match deletion"
    );

    await page.goto("/admin/matches");

    const row = matchRow(
      page,
      context.match._id
    );

    await expect(row).toBeVisible();

    const deleteButton = row.getByRole(
      "button",
      {
        name: "Delete",
        exact: true,
      }
    );

    await expect(
      deleteButton
    ).toBeEnabled();

    let confirmationMessage = "";

    // Capture the warning and cancel.
    page.once("dialog", async (dialog) => {
      confirmationMessage = dialog.message();

      await dialog.dismiss();
    });

    await deleteButton.click();

    expect(confirmationMessage).toContain(
      "Deleting an abandoned match may change tournament standings."
    );

    await expect(row).toBeVisible();

    const unchanged = await getMatch(
      request,
      context.match._id
    );

    expect(unchanged.status).toBe(
      "ABANDONED"
    );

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
      `/api/matches/${context.match._id}`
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
      matchRow(page, context.match._id)
    ).toHaveCount(0);
  });
});