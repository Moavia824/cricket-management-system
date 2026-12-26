import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import {
  createTestTournament,
  createTestTeam,
} from "./helpers/testData.js";

const ADMIN_TOURNAMENTS_URL = "/admin/tournaments";

function uniqueName(prefix) {
  return `${prefix} ${randomUUID().slice(0, 8)}`;
}

function futureDate(days) {
  return new Date(
    Date.now() + days * 24 * 60 * 60 * 1000
  )
    .toISOString()
    .slice(0, 10);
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

async function openCreateForm(page) {
  await page.goto(ADMIN_TOURNAMENTS_URL);

  await page
    .getByRole("button", {
      name: "Create Tournament",
      exact: true,
    })
    .click();

  await expect(
    page.getByRole("heading", {
      name: "Create Tournament",
      exact: true,
    })
  ).toBeVisible();

  return page.locator("form");
}

async function getTournament(request, tournamentId) {
  const response = await request.get(
    `/api/tournaments/${tournamentId}`
  );

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);

  return body.data;
}

test.describe("Admin Tournament Management", () => {
  test("creates a tournament and persists its data", async ({
    page,
    request,
  }) => {
    const name = uniqueName("E2E Create Cup");
    const startDate = futureDate(2);
    const endDate = futureDate(5);

    const form = await openCreateForm(page);

    await form
      .getByLabel("Tournament Name", { exact: true })
      .fill(name);

    await form
      .getByLabel("Format", { exact: true })
      .selectOption("Custom");

    await form
      .getByLabel("Overs per Innings")
      .fill("5");

    await form
      .getByLabel("Start Date", { exact: true })
      .fill(startDate);

    await form
      .getByLabel("End Date", { exact: true })
      .fill(endDate);

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            "/api/tournaments" &&
          response.request().method() === "POST"
      ),

      form
        .getByRole("button", {
          name: "Create Tournament",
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
        "Tournament created successfully",
        { exact: true }
      )
    ).toBeVisible();

    const row = tournamentRow(page, name);

    await expect(row).toBeVisible();

    await expect(
      row.getByRole("cell", {
        name: "Custom",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      row.getByRole("cell", {
        name: "5",
        exact: true,
      })
    ).toBeVisible();

    const saved = await getTournament(
      request,
      body.data._id
    );

    expect(saved.name).toBe(name);
    expect(saved.format).toBe("Custom");
    expect(saved.overs).toBe(5);
    expect(saved.status).toBe("UPCOMING");

    expect(saved.startDate.slice(0, 10)).toBe(startDate);
    expect(saved.endDate.slice(0, 10)).toBe(endDate);

    await page.reload();

    await expect(
      tournamentRow(page, name)
    ).toBeVisible();
  });

  test("enforces format-specific overs configuration", async ({
    page,
  }) => {
    const form = await openCreateForm(page);

    const format = form.getByLabel("Format", {
      exact: true,
    });

    const overs = form.getByLabel("Overs per Innings");

    await expect(format).toHaveValue("T20");
    await expect(overs).toHaveValue("20");
    await expect(overs).toBeDisabled();

    await format.selectOption("ODI");

    await expect(overs).toHaveValue("50");
    await expect(overs).toBeDisabled();

    await format.selectOption("Custom");

    await expect(overs).toBeEnabled();
    await expect(overs).toHaveValue("");

    await overs.fill("10");

    await expect(overs).toHaveValue("10");

    await format.selectOption("T20");

    await expect(overs).toHaveValue("20");
    await expect(overs).toBeDisabled();
  });

  test("updates a tournament without modifying its format or overs", async ({
    page,
    request,
  }) => {
    const tournament = await createTestTournament(request);

    const updatedName = uniqueName("E2E Updated Cup");
    const updatedEndDate = futureDate(10);

    await page.goto(ADMIN_TOURNAMENTS_URL);

    await tournamentRow(page, tournament.name)
      .getByRole("button", {
        name: "Edit",
        exact: true,
      })
      .click();

    await expect(
      page.getByRole("heading", {
        name: "Edit Tournament",
        exact: true,
      })
    ).toBeVisible();

    const form = page.locator("form");

    await expect(
      form.getByLabel("Tournament Name", {
        exact: true,
      })
    ).toHaveValue(tournament.name);

    await expect(
      form.getByLabel("Format", { exact: true })
    ).toBeDisabled();

    await expect(
      form.getByLabel("Overs per Innings")
    ).toBeDisabled();

    await form
      .getByLabel("Tournament Name", {
        exact: true,
      })
      .fill(updatedName);

    await form
      .getByLabel("End Date", { exact: true })
      .fill(updatedEndDate);

    await form
      .getByRole("button", {
        name: "Save Changes",
        exact: true,
      })
      .click();

    await expect(
      page.getByText(
        "Tournament updated successfully",
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      tournamentRow(page, updatedName)
    ).toBeVisible();

    await expect(
      tournamentRow(page, tournament.name)
    ).toHaveCount(0);

    const saved = await getTournament(
      request,
      tournament._id
    );

    expect(saved.name).toBe(updatedName);
    expect(saved.format).toBe(tournament.format);
    expect(saved.overs).toBe(tournament.overs);

    expect(saved.endDate.slice(0, 10)).toBe(
      updatedEndDate
    );
  });

  test("rejects an end date before the start date", async ({
    page,
    request,
  }) => {
    const name = uniqueName("E2E Invalid Date Cup");

    const form = await openCreateForm(page);

    await form
      .getByLabel("Tournament Name", {
        exact: true,
      })
      .fill(name);

    await form
      .getByLabel("Start Date", { exact: true })
      .fill(futureDate(5));

    await form
      .getByLabel("End Date", { exact: true })
      .fill(futureDate(2));

    await form
      .getByRole("button", {
        name: "Create Tournament",
        exact: true,
      })
      .click();

    await expect(
      form.getByRole("alert")
    ).toHaveText("End date must be after start date.");

    await expect(
      form.getByRole("button", {
        name: "Create Tournament",
        exact: true,
      })
    ).toBeEnabled();

    const response = await request.get(
      "/api/tournaments"
    );

    expect(response.status()).toBe(200);

    const body = await response.json();

    expect(body.success).toBe(true);

    expect(
      body.data.some(
        (tournament) => tournament.name === name
      )
    ).toBe(false);
  });

  test("supports deletion cancellation and confirmed deletion", async ({
    page,
    request,
  }) => {
    const tournament = await createTestTournament(request);

    await page.goto(ADMIN_TOURNAMENTS_URL);

    const row = tournamentRow(page, tournament.name);

    await expect(row).toBeVisible();

    const deleteButton = row.getByRole("button", {
      name: "Delete",
      exact: true,
    });

    // Cancel deletion.
    page.once("dialog", (dialog) => dialog.dismiss());

    await deleteButton.click();

    await expect(row).toBeVisible();

    const existing = await getTournament(
      request,
      tournament._id
    );

    expect(existing._id).toBe(tournament._id);

    // Confirm deletion.
    page.once("dialog", (dialog) => dialog.accept());

    await deleteButton.click();

    await expect(
      page.getByText(
        "Tournament deleted successfully",
        { exact: true }
      )
    ).toBeVisible();

    await expect(row).toHaveCount(0);

    const response = await request.get(
      `/api/tournaments/${tournament._id}`
    );

    expect(response.status()).toBe(404);

    await page.reload();

    await expect(row).toHaveCount(0);
  });

  test("prevents deleting a tournament with associated teams", async ({
    page,
    request,
  }) => {
    const tournament = await createTestTournament(request);

    await createTestTeam(
      request,
      tournament._id,
      {
        name: uniqueName("E2E Protected Team"),
        shortName: "EPT",
      }
    );

    await page.goto(ADMIN_TOURNAMENTS_URL);

    const row = tournamentRow(page, tournament.name);

    await expect(row).toBeVisible();

    page.once("dialog", (dialog) => dialog.accept());

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/tournaments/${tournament._id}` &&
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
      "Tournament cannot be deleted while associated teams or matches exist"
    );

    await expect(row).toBeVisible();

    const saved = await getTournament(
      request,
      tournament._id
    );

    expect(saved._id).toBe(tournament._id);
  });
});