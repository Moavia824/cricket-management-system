const dotenv = require("dotenv");
const fs = require("node:fs");
const path = require("node:path");

const isE2E = process.argv.includes("--e2e");

if (!isE2E) {
  dotenv.config();
}

const express = require("express");
const connectDB = require("./src/config/db");

const {
  E2E_PORT,
} = require("./src/config/e2eConfig");

const tournamentRoutes = require("./src/routes/tournamentRoutes");
const errorHandler = require("./src/middleware/errorHandler");
const teamRoutes = require("./src/routes/teamRoutes");
const playerRoutes = require("./src/routes/playerRoutes");
const matchRoutes = require("./src/routes/matchRoutes");
const inningsRoutes = require("./src/routes/inningsRoutes");
const dashboardRoutes = require("./src/routes/dashboardRoutes");

const app = express();

const PORT = isE2E
  ? E2E_PORT
  : process.env.PORT || 8000;

app.use(express.json());

app.get("/", (req, res) => {
  if (isE2E) {
    return res.json({
      service: "cricket-backend",
      environment: "e2e",
      database: app.locals.e2eDatabaseName,
    });
  }

  return res.send("API Running");
});

app.use("/api/teams", teamRoutes);
app.use("/api/tournaments", tournamentRoutes);
app.use("/api/players", playerRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/innings", inningsRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.use(errorHandler);

const startServer = async () => {
  try {
    if (isE2E) {
      const envPath = path.join(
        __dirname,
        ".env.e2e"
      );

      const envFile = fs.readFileSync(
        envPath,
        "utf8"
      );

      const testEnv = dotenv.parse(envFile);

      const connection = await connectDB({
        e2e: true,
        e2eUri: testEnv.E2E_MONGODB_URI,
      });

      app.locals.e2eDatabaseName =
        connection.connection.name;

      app.listen(PORT, "127.0.0.1", () => {
        console.log(
          `E2E backend running on http://127.0.0.1:${PORT}`
        );
      });

      return;
    }

    await connectDB();

    app.listen(PORT, () => {
      console.log(
        `Server running on port ${PORT}`
      );
    });
  } catch (error) {
    console.error(
      `Application boot sequence failed: ${error.message}`
    );

    process.exit(1);
  }
};

startServer();