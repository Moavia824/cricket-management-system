const test = require("node:test");
const assert = require("node:assert/strict");

const {
  E2E_DATABASE_NAME,
  validateE2EMongoUri,
  assertE2EDatabaseName,
} = require("../src/config/e2eConfig");

const validUri =
  "mongodb+srv://cricket-e2e-user:test-password@example.mongodb.net/cricket-management-test";

test("accepts the isolated E2E connection URI", () => {
  assert.equal(
    validateE2EMongoUri(validUri),
    validUri
  );
});

test("rejects a missing E2E connection URI", () => {
  assert.throws(
    () => validateE2EMongoUri(undefined),
    /E2E_MONGODB_URI is required/
  );
});

test("rejects an invalid MongoDB connection URI", () => {
  assert.throws(
    () => validateE2EMongoUri("invalid-uri"),
    /Invalid E2E MongoDB connection string/
  );
});

test("rejects the development database", () => {
  const uri =
    "mongodb+srv://cricket-e2e-user:test-password@example.mongodb.net/cricket-management";

  assert.throws(
    () => validateE2EMongoUri(uri),
    /E2E connection must target/
  );
});

test("rejects an unauthorized database username", () => {
  const uri =
    "mongodb+srv://development-user:test-password@example.mongodb.net/cricket-management-test";

  assert.throws(
    () => validateE2EMongoUri(uri),
    /E2E connection must use/
  );
});

test("rejects a missing database password", () => {
  const uri =
    "mongodb+srv://cricket-e2e-user@example.mongodb.net/cricket-management-test";

  assert.throws(
    () => validateE2EMongoUri(uri),
    /E2E database password is required/
  );
});

test("accepts the expected connected database name", () => {
  assert.doesNotThrow(() => {
    assertE2EDatabaseName(E2E_DATABASE_NAME);
  });
});

test("rejects an unsafe connected database name", () => {
  assert.throws(
    () => assertE2EDatabaseName("cricket-management"),
    /Unsafe E2E database connection detected/
  );
});