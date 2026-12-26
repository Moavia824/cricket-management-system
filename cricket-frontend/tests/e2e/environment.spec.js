import { test, expect } from "@playwright/test";

const expectedIdentity = {
  service: "cricket-backend",
  environment: "e2e",
  database: "cricket-management-test",
};

test.describe("E2E Environment Integration", () => {
  test("backend is connected to the isolated test database", async ({
    request,
  }) => {
    const response = await request.get(
      "http://127.0.0.1:8001/"
    );

    expect(response.ok()).toBeTruthy();

    const body = await response.json();

    expect(body).toEqual(expectedIdentity);
  });

  test("frontend proxy targets the isolated E2E backend", async ({
    request,
  }) => {
    const response = await request.get(
      "/__e2e_backend"
    );

    expect(response.ok()).toBeTruthy();

    const body = await response.json();

    expect(body).toEqual(expectedIdentity);
  });

  test("tournament API returns valid database records", async ({
    request,
  }) => {
    const response = await request.get(
      "/api/tournaments"
    );

    expect(response.ok()).toBeTruthy();

    const body = await response.json();

    expect(body.success).toBe(true);

    expect(Array.isArray(body.data)).toBe(true);

    expect(body.count).toBe(body.data.length);
  });

  test("dashboard API returns valid analytics data", async ({
    request,
  }) => {
    const response = await request.get(
      "/api/dashboard"
    );

    expect(response.ok()).toBeTruthy();

    const body = await response.json();

    expect(body.success).toBe(true);

    expect(body.data).toEqual(
      expect.objectContaining({
        liveMatches: expect.any(Array),
        upcomingMatches: expect.any(Array),
        recentResults: expect.any(Array),
        activeTournaments: expect.any(Array),
      })
    );
  });
});