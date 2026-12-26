const mongoose = require("mongoose");

const {
  E2E_DATABASE_NAME,
  validateE2EMongoUri,
  assertE2EDatabaseName,
} = require("./e2eConfig");

const connectDB = async ({
  e2e = false,
  e2eUri,
} = {}) => {
  try {
    if (e2e) {
      const uri = validateE2EMongoUri(e2eUri);

      const conn = await mongoose.connect(uri, {
        dbName: E2E_DATABASE_NAME,
      });

      assertE2EDatabaseName(conn.connection.name);

      console.log(
        `E2E MongoDB Connected: ${conn.connection.name}`
      );

      return conn;
    }

    const conn = await mongoose.connect(
      process.env.MONGODB_URI
    );

    console.log(
      `MongoDB Connected Successfully: ${conn.connection.host}`
    );

    return conn;
  } catch (error) {
    if (e2e) {
      console.error(
        "E2E database connection failed. Verify the isolated testing configuration."
      );
    } else {
      console.error(
        `Database Connection Error: ${error.message}`
      );
    }

    process.exit(1);
  }
};

module.exports = connectDB;