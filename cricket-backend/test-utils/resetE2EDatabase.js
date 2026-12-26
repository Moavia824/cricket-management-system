const fs = require("node:fs");
const path = require("node:path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");

const {
  E2E_DATABASE_NAME,
  validateE2EMongoUri,
  assertE2EDatabaseName,
} = require("../src/config/e2eConfig");

const BallEvent = require("../src/models/BallEvent");
const Innings = require("../src/models/Innings");
const Match = require("../src/models/Match");
const Player = require("../src/models/Player");
const Team = require("../src/models/Team");
const Tournament = require("../src/models/Tournament");

const models = [
  BallEvent,
  Innings,
  Match,
  Player,
  Team,
  Tournament,
];

async function resetE2EDatabase() {
  if (!process.argv.includes("--confirm-e2e-reset")) {
    throw new Error(
      "Explicit E2E reset confirmation is required"
    );
  }

  const envPath = path.join(
    __dirname,
    "..",
    ".env.e2e"
  );

  const testEnv = dotenv.parse(
    fs.readFileSync(envPath, "utf8")
  );

  const uri = validateE2EMongoUri(
    testEnv.E2E_MONGODB_URI
  );

  await mongoose.connect(uri, {
    dbName: E2E_DATABASE_NAME,
    autoIndex: false,
    autoCreate: false,
  });

  assertE2EDatabaseName(
    mongoose.connection.name
  );

  const session =
    await mongoose.startSession();

  try {
    const results = await session.withTransaction(
      async () => {
        const deletedRecords = [];

        for (const model of models) {
          const result =
            await model.collection.deleteMany(
              {},
              { session }
            );

          deletedRecords.push({
            collection: model.collection.name,
            deletedCount: result.deletedCount,
          });
        }

        return deletedRecords;
      }
    );

    console.log(
      `Reset database: ${mongoose.connection.name}`
    );

    for (const result of results) {
      console.log(
        `${result.collection}: ${result.deletedCount} records deleted`
      );
    }

    console.log(
      "E2E database reset completed successfully"
    );
  } finally {
    await session.endSession();
  }
}

resetE2EDatabase()
  .catch((error) => {
    console.error(
      "E2E database reset failed:",
      error.name
    );

    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });