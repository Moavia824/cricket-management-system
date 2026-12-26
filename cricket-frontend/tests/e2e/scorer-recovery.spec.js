import { test, expect } from "@playwright/test";

import {
  createScoringFixture,
  startScoringFixture,
  setupScoringFixture,
  readScoringResource,
  recordScoringDelivery,
} from "./helpers/scoringData.js";

// --------------------------------------------------
// Test helpers
// --------------------------------------------------

async function prepareInnings(request) {
  const fixture = await createScoringFixture(request, {
    overs: 2,
  });

  const started = await startScoringFixture(
    request,
    fixture,
  );

  return setupScoringFixture(request, started);
}

function storageKey(matchId) {
  return `cricket-pending-delivery:${matchId}`;
}

function pendingCard(page) {
  return page.locator(".pending-delivery-card");
}

function deliveryButton(page, name = "Four (4)") {
  return page.getByRole("button", {
    name,
    exact: true,
  });
}

function deliveryRoute(inningsId) {
  return `**/api/innings/${inningsId}/deliveries`;
}

async function readPendingDelivery(page, matchId) {
  return page.evaluate((key) => {
    const stored = sessionStorage.getItem(key);

    return stored ? JSON.parse(stored) : null;
  }, storageKey(matchId));
}

async function expectScore(page, score, overs) {
  const scoreboard = page.locator(".scorer-scoreboard");

  await expect(
    scoreboard.locator(".scorer-scoreboard-score"),
  ).toHaveText(score);

  await expect(
    scoreboard.getByText(`${overs} / 2 overs`, {
      exact: true,
    }),
  ).toBeVisible();
}

async function expectScoringBlocked(page) {
  await expect(
    deliveryButton(page, "Record dot ball"),
  ).toBeDisabled();

  await expect(
    deliveryButton(page, "Six (6)"),
  ).toBeDisabled();

  await expect(
    page.getByRole("button", {
      name: "Undo Last Delivery",
      exact: true,
    }),
  ).toBeDisabled();
}

async function expectDatabaseState(
  request,
  inningsId,
  runs,
  legalBalls,
  deliveryCount,
) {
  const innings = await readScoringResource(
    request,
    `/api/innings/${inningsId}`,
  );

  expect(innings.totalRuns).toBe(runs);
  expect(innings.legalBalls).toBe(legalBalls);

  const deliveries = await readScoringResource(
    request,
    `/api/innings/${inningsId}/deliveries`,
  );

  expect(deliveries).toHaveLength(deliveryCount);

  return {
    innings,
    deliveries,
  };
}

async function retryPendingDelivery(
  page,
  inningsId,
  expectedStatus,
) {
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/innings/${inningsId}/deliveries` &&
        response.request().method() === "POST",
    ),

    pendingCard(page).getByRole("button", {
      name: "Retry Same Delivery",
      exact: true,
    }).click(),
  ]);

  expect(response.status()).toBe(expectedStatus);

  const body = await response.json();

  expect(body.success).toBe(true);

  await expect(pendingCard(page)).toHaveCount(0);

  await expect(
    page.locator(".scorer-action-success"),
  ).toHaveText(body.message);

  return body.data;
}

// --------------------------------------------------
// Test suite
// --------------------------------------------------

test.describe("Scoring Recovery and Idempotency", () => {
  test.setTimeout(120000);

  // TEST 1

  test("preserves an unsubmitted delivery across reload and safely retries it", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);

    const matchId = fixture.match._id;
    const inningsId = fixture.innings._id;
    const routePattern = deliveryRoute(inningsId);

    await page.goto(`/scorer/matches/${matchId}`);

    await expect(deliveryButton(page)).toBeEnabled();

    let interceptedPayload;

    // Simulate failure before reaching the backend.

    await page.route(routePattern, async (route) => {
      if (route.request().method() !== "POST") {
        return route.continue();
      }

      interceptedPayload =
        route.request().postDataJSON();

      await route.abort("failed");
    });

    await deliveryButton(page).click();

    await expect(
      pendingCard(page).getByRole("heading", {
        name: "Pending Delivery",
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.locator(".scorer-action-error"),
    ).toContainText("Delivery status is uncertain");

    await expectScoringBlocked(page);

    // No delivery should have reached the backend.

    await expectDatabaseState(
      request,
      inningsId,
      0,
      0,
      0,
    );

    const pending = await readPendingDelivery(
      page,
      matchId,
    );

    expect(pending).toBeTruthy();
    expect(pending.inningsId).toBe(inningsId);

    expect(pending.payload).toEqual(interceptedPayload);

    expect(pending.payload.runsOffBat).toBe(4);
    expect(pending.payload.boundary).toBe(4);
    expect(pending.payload.clientEventId).toBeTruthy();

    // Restore the connection.

    await page.unroute(routePattern);

    // Reloading must preserve the pending request.

    await page.reload();

    await expect(pendingCard(page)).toBeVisible();

    await expectScoringBlocked(page);

    expect(
      await readPendingDelivery(page, matchId),
    ).toEqual(pending);

    // Retry the original request.

    const retried = await retryPendingDelivery(
      page,
      inningsId,
      201,
    );

    expect(retried.ballEvent.clientEventId).toBe(
      pending.payload.clientEventId,
    );

    await expectScore(page, "4/0", "0.1");

    expect(
      await readPendingDelivery(page, matchId),
    ).toBeNull();

    await expectDatabaseState(
      request,
      inningsId,
      4,
      1,
      1,
    );

    await expect(deliveryButton(page)).toBeEnabled();
  });

  // TEST 2

  test("prevents duplicate scoring when the backend commits but its response is lost", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);

    const matchId = fixture.match._id;
    const inningsId = fixture.innings._id;
    const routePattern = deliveryRoute(inningsId);

    await page.goto(`/scorer/matches/${matchId}`);

    await expect(deliveryButton(page)).toBeEnabled();

    let committedStatus;
    let committedBody;

    await page.route(routePattern, async (route) => {
      if (route.request().method() !== "POST") {
        return route.continue();
      }

      // Send the real request to the backend.

      const response = await route.fetch();

      committedStatus = response.status();
      committedBody = await response.json();

      // Simulate the response being lost.

      await route.abort("failed");
    });

    await deliveryButton(page).click();

    await expect(pendingCard(page)).toBeVisible();

    await expect(
      page.locator(".scorer-action-error"),
    ).toContainText("Delivery status is uncertain");

    expect(committedStatus).toBe(201);
    expect(committedBody.success).toBe(true);

    const originalEvent = committedBody.data.ballEvent;

    await expectScoringBlocked(page);

    // Backend has already committed the delivery once.

    const committed = await expectDatabaseState(
      request,
      inningsId,
      4,
      1,
      1,
    );

    const pending = await readPendingDelivery(
      page,
      matchId,
    );

    expect(pending.payload.clientEventId).toBe(
      originalEvent.clientEventId,
    );

    await page.unroute(routePattern);

    // Reload retrieves the actual persisted score.

    await page.reload();

    await expectScore(page, "4/0", "0.1");

    await expect(pendingCard(page)).toBeVisible();
    await expectScoringBlocked(page);

    // Same request must return the existing delivery.

    const retried = await retryPendingDelivery(
      page,
      inningsId,
      200,
    );

    expect(retried.ballEvent._id).toBe(
      originalEvent._id,
    );

    expect(retried.ballEvent.clientEventId).toBe(
      originalEvent.clientEventId,
    );

    expect(retried.innings.nextDeliverySequence).toBe(
      committed.innings.nextDeliverySequence,
    );

    await expect(
      page.locator(".scorer-action-success"),
    ).toHaveText("Delivery already recorded");

    await expectScore(page, "4/0", "0.1");

    await expectDatabaseState(
      request,
      inningsId,
      4,
      1,
      1,
    );

    expect(
      await readPendingDelivery(page, matchId),
    ).toBeNull();

    await expect(deliveryButton(page)).toBeEnabled();
  });

  // TEST 3

  test("clears a definitively rejected delivery and resumes scoring", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);

    const matchId = fixture.match._id;
    const inningsId = fixture.innings._id;
    const routePattern = deliveryRoute(inningsId);

    await page.goto(`/scorer/matches/${matchId}`);

    await expect(deliveryButton(page)).toBeEnabled();

    let rejectedStatus;
    let rejectedEventId;

    await page.route(routePattern, async (route) => {
      if (route.request().method() !== "POST") {
        return route.continue();
      }

      const payload = route.request().postDataJSON();

      rejectedEventId = payload.clientEventId;

      // Forward an invalid delivery to trigger
      // a real backend validation error.

      const response = await route.fetch({
        postData: {
          ...payload,
          runsOffBat: 7,
        },
      });

      rejectedStatus = response.status();

      await route.fulfill({ response });
    });

    await deliveryButton(page).click();

    await expect(
      page.locator(".scorer-action-error"),
    ).toHaveText("Invalid runs off bat");

    expect(rejectedStatus).toBe(400);

    await expect(pendingCard(page)).toHaveCount(0);

    expect(
      await readPendingDelivery(page, matchId),
    ).toBeNull();

    await expectDatabaseState(
      request,
      inningsId,
      0,
      0,
      0,
    );

    await expect(deliveryButton(page)).toBeEnabled();

    // Restore valid request forwarding.

    await page.unroute(routePattern);

    const valid = await recordScoringDelivery(
      page,
      inningsId,
      "Four (4)",
    );

    expect(valid.ballEvent.clientEventId)
      .not.toBe(rejectedEventId);

    await expectScore(page, "4/0", "0.1");

    await expectDatabaseState(
      request,
      inningsId,
      4,
      1,
      1,
    );
  });

  // TEST 4

  test("does not submit a delivery when browser storage cannot persist the request", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);

    const matchId = fixture.match._id;
    const inningsId = fixture.innings._id;

    await page.goto(`/scorer/matches/${matchId}`);

    await expect(deliveryButton(page)).toBeEnabled();

    // Simulate failure when saving only the
    // pending-delivery sessionStorage key.

    await page.evaluate((key) => {
      const originalSetItem = Storage.prototype.setItem;

      Storage.prototype.setItem = function (name, value) {
        if (this === sessionStorage && name === key) {
          throw new Error("Simulated storage write failure");
        }

        return originalSetItem.call(this, name, value);
      };
    }, storageKey(matchId));

    let submittedRequests = 0;

    page.on("request", (outgoingRequest) => {
      if (
        outgoingRequest.method() === "POST" &&
        new URL(outgoingRequest.url()).pathname ===
          `/api/innings/${inningsId}/deliveries`
      ) {
        submittedRequests += 1;
      }
    });

    await deliveryButton(page).click();

    await expect(
      page.locator(".scorer-action-error"),
    ).toContainText(
      "Unable to prepare a recoverable delivery request",
    );

    await expect(
      page.locator(".scorer-action-error"),
    ).toContainText("No delivery was submitted");

    expect(submittedRequests).toBe(0);

    await expect(pendingCard(page)).toHaveCount(0);

    await expectDatabaseState(
      request,
      inningsId,
      0,
      0,
      0,
    );

    // A reload removes the simulated storage override.

    await page.reload();

    await expect(deliveryButton(page)).toBeEnabled();

    await recordScoringDelivery(
      page,
      inningsId,
      "Four (4)",
    );

    expect(submittedRequests).toBe(1);

    await expectDatabaseState(
      request,
      inningsId,
      4,
      1,
      1,
    );
  });

  // TEST 5

  test("clears resolved pending storage without resubmitting a confirmed delivery", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);

    const matchId = fixture.match._id;
    const inningsId = fixture.innings._id;

    await page.goto(`/scorer/matches/${matchId}`);

    await expect(deliveryButton(page)).toBeEnabled();

    // Simulate a storage cleanup failure.

    await page.evaluate((key) => {
      const originalRemoveItem =
        Storage.prototype.removeItem;

      Storage.prototype.removeItem = function (name) {
        const cleanupAllowed = sessionStorage.getItem(
          "e2e-allow-storage-cleanup",
        );

        if (
          this === sessionStorage &&
          name === key &&
          !cleanupAllowed
        ) {
          throw new Error(
            "Simulated storage cleanup failure",
          );
        }

        return originalRemoveItem.call(this, name);
      };
    }, storageKey(matchId));

    let submittedRequests = 0;

    page.on("request", (outgoingRequest) => {
      if (
        outgoingRequest.method() === "POST" &&
        new URL(outgoingRequest.url()).pathname ===
          `/api/innings/${inningsId}/deliveries`
      ) {
        submittedRequests += 1;
      }
    });

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/innings/${inningsId}/deliveries` &&
          response.request().method() === "POST",
      ),

      deliveryButton(page).click(),
    ]);

    expect(response.status()).toBe(201);

    await expect(
      pendingCard(page).getByRole("heading", {
        name: "Pending Storage Cleanup",
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.locator(".scorer-action-error"),
    ).toContainText("browser storage cleanup failed");

    await expectScore(page, "4/0", "0.1");

    await expectScoringBlocked(page);

    expect(
      await readPendingDelivery(page, matchId),
    ).toBeTruthy();

    expect(submittedRequests).toBe(1);

    await expectDatabaseState(
      request,
      inningsId,
      4,
      1,
      1,
    );

    // Retry cleanup while storage is still failing.

    await pendingCard(page).getByRole("button", {
      name: "Retry Clearing Storage",
      exact: true,
    }).click();

    await expect(
      page.locator(".scorer-action-error"),
    ).toContainText("Browser storage cleanup failed again");

    expect(submittedRequests).toBe(1);

    // Resolve the simulated storage problem.

    await page.evaluate(() => {
      sessionStorage.setItem(
        "e2e-allow-storage-cleanup",
        "true",
      );
    });

    await pendingCard(page).getByRole("button", {
      name: "Retry Clearing Storage",
      exact: true,
    }).click();

    await expect(pendingCard(page)).toHaveCount(0);

    await expect(
      page.locator(".scorer-action-success"),
    ).toHaveText("Resolved delivery request cleared.");

    expect(
      await readPendingDelivery(page, matchId),
    ).toBeNull();

    // Cleanup must not send another delivery request.

    expect(submittedRequests).toBe(1);

    await expectDatabaseState(
      request,
      inningsId,
      4,
      1,
      1,
    );

    await expect(deliveryButton(page)).toBeEnabled();
  });

  // TEST 6

  test("blocks scoring when pending delivery storage is corrupted", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);

    const matchId = fixture.match._id;
    const inningsId = fixture.innings._id;

    await page.goto(`/scorer/matches/${matchId}`);

    await expect(deliveryButton(page)).toBeEnabled();

    // Store intentionally malformed JSON.

    await page.evaluate((key) => {
      sessionStorage.setItem(
        key,
        "{invalid pending delivery",
      );
    }, storageKey(matchId));

    await page.reload();

    await expect(
      page.locator(".scorer-action-error"),
    ).toContainText(
      "Unable to recover the pending delivery from browser storage",
    );

    await expect(
      page.locator(".scorer-action-error"),
    ).toContainText("Scoring is blocked");

    await expectScoringBlocked(page);

    await expect(pendingCard(page)).toHaveCount(0);

    // Verify the actual persisted delivery history.

    await expectDatabaseState(
      request,
      inningsId,
      0,
      0,
      0,
    );

    // Simulate manual storage recovery only after
    // verifying that no delivery was recorded.

    await page.evaluate((key) => {
      sessionStorage.removeItem(key);
    }, storageKey(matchId));

    await page.reload();

    await expect(
      page.locator(".scorer-action-error"),
    ).toHaveCount(0);

    await expect(deliveryButton(page)).toBeEnabled();

    await recordScoringDelivery(
      page,
      inningsId,
      "Record 1 non-boundary runs",
    );

    await expectScore(page, "1/0", "0.1");

    await expectDatabaseState(
      request,
      inningsId,
      1,
      1,
      1,
    );
  });

  // TEST 7

  test("accepts identical retries but rejects conflicting or previously undone event IDs", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);

    const matchId = fixture.match._id;
    const inningsId = fixture.innings._id;

    await page.goto(`/scorer/matches/${matchId}`);

    const original = await recordScoringDelivery(
      page,
      inningsId,
      "Four (4)",
    );

    const payload = {
      clientEventId: original.ballEvent.clientEventId,
      runsOffBat: 4,
      boundary: 4,
      extras: {},
      wicket: null,
    };

    // Identical request returns the original event.

    const duplicate = await request.post(
      `/api/innings/${inningsId}/deliveries`,
      {
        data: payload,
      },
    );

    expect(duplicate.status()).toBe(200);

    const duplicateBody = await duplicate.json();

    expect(duplicateBody.success).toBe(true);

    expect(duplicateBody.message).toBe(
      "Delivery already recorded",
    );

    expect(duplicateBody.data.ballEvent._id).toBe(
      original.ballEvent._id,
    );

    const afterDuplicate = await expectDatabaseState(
      request,
      inningsId,
      4,
      1,
      1,
    );

    expect(
      afterDuplicate.innings.nextDeliverySequence,
    ).toBe(original.innings.nextDeliverySequence);

    // Same event ID with a different payload.

    const conflicting = await request.post(
      `/api/innings/${inningsId}/deliveries`,
      {
        data: {
          ...payload,
          runsOffBat: 6,
          boundary: 6,
        },
      },
    );

    expect(conflicting.status()).toBe(409);

    const conflictingBody = await conflicting.json();

    expect(conflictingBody.success).toBe(false);

    expect(conflictingBody.message).toBe(
      "Event ID has already been used",
    );

    await expectDatabaseState(
      request,
      inningsId,
      4,
      1,
      1,
    );

    // Undo the original delivery.

    const undoResponse = await request.post(
      `/api/innings/${inningsId}/undo`,
      {
        data: {
          clientEventId: payload.clientEventId,
        },
      },
    );

    expect(undoResponse.status()).toBe(200);

    expect((await undoResponse.json()).success)
      .toBe(true);

    // Previously undone IDs cannot be reused.

    const reused = await request.post(
      `/api/innings/${inningsId}/deliveries`,
      {
        data: payload,
      },
    );

    expect(reused.status()).toBe(409);

    expect((await reused.json()).message).toBe(
      "Event ID has already been used",
    );

    await expectDatabaseState(
      request,
      inningsId,
      0,
      0,
      0,
    );

    const completeHistory = await readScoringResource(
      request,
      `/api/innings/${inningsId}/deliveries?includeUndone=true`,
    );

    expect(completeHistory).toHaveLength(1);
    expect(completeHistory[0].isUndone).toBe(true);

    // Refresh to verify the UI reflects the persisted state.

    await page.reload();

    await expectScore(page, "0/0", "0.0");

    await expect(
      page.getByText("No deliveries recorded yet.", {
        exact: true,
      }),
    ).toBeVisible();
  });
});