-- Separate databases for integration tests and Prisma's shadow database (migrate dev).
CREATE DATABASE IF NOT EXISTS nilevia_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS nilevia_shadow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON nilevia_test.* TO 'nilevia'@'%';
GRANT ALL PRIVILEGES ON nilevia_shadow.* TO 'nilevia'@'%';
