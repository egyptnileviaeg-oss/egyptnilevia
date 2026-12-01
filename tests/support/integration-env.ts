// Environment for integration tests. TEST_DATABASE_URL points at a disposable database.
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "mysql://nilevia:nilevia@localhost:3306/nilevia_test";
process.env.APP_URL = "http://localhost:3000";
process.env.BETTER_AUTH_SECRET = "integration-test-secret-integration-test-secret";
process.env.EMAIL_TRANSPORT = "memory";
process.env.AUTH_CHECK_BREACHED_PASSWORDS = "false";
process.env.CRON_SECRET = "integration-cron-secret-0123456789";
