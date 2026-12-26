const E2E_DATABASE_NAME = "cricket-management-test";
const E2E_DATABASE_USER = "cricket-e2e-user";
const E2E_PORT = 8001;

const validateE2EMongoUri = (uri) => {
  if (typeof uri !== "string" || !uri.trim()) {
    throw new Error("E2E_MONGODB_URI is required");
  }

  let parsedUri;

  try {
    parsedUri = new URL(uri);
  } catch {
    throw new Error("Invalid E2E MongoDB connection string");
  }

  if (parsedUri.protocol !== "mongodb+srv:") {
    throw new Error("E2E requires an Atlas MongoDB connection string");
  }

  if (parsedUri.pathname !== `/${E2E_DATABASE_NAME}`) {
    throw new Error(
      `E2E connection must target ${E2E_DATABASE_NAME}`
    );
  }

  if (parsedUri.username !== E2E_DATABASE_USER) {
    throw new Error(
      `E2E connection must use ${E2E_DATABASE_USER}`
    );
  }

  if (!parsedUri.password) {
    throw new Error("E2E database password is required");
  }

  return uri;
};

const assertE2EDatabaseName = (databaseName) => {
  if (databaseName !== E2E_DATABASE_NAME) {
    throw new Error("Unsafe E2E database connection detected");
  }
};

module.exports = {
  E2E_DATABASE_NAME,
  E2E_DATABASE_USER,
  E2E_PORT,
  validateE2EMongoUri,
  assertE2EDatabaseName,
};