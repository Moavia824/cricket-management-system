import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",

  globalSetup: "./tests/e2e/global-setup.js",

  fullyParallel: false,

  workers: 1,

  retries: 0,

  timeout: 30000,

  expect: {
    timeout: 10000,
  },

  reporter: [
    ["list"],
    ["html", { open: "never" }],
  ],

  use: {
    baseURL: "http://127.0.0.1:5174",

    trace: "retain-on-failure",

    screenshot: "only-on-failure",

    video: "retain-on-failure",
  },

  projects: [
    {
      name: "chromium",

      use: {
        ...devices["Desktop Chrome"],
      },
    },
  ],

  webServer: [
    {
      name: "E2E Backend",

      cwd: "../cricket-backend",

      command: "npm run start:e2e",

      url: "http://127.0.0.1:8001",

      reuseExistingServer: false,

      timeout: 120000,

      stdout: "pipe",

      stderr: "pipe",
    },
    {
      name: "E2E Frontend",

      command: "npm run dev:e2e",

      url: "http://127.0.0.1:5174",

      reuseExistingServer: false,

      timeout: 60000,

      stdout: "pipe",

      stderr: "pipe",
    },
  ],
});