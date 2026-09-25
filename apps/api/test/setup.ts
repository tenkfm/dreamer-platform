/*
  Tests run with NODE_ENV=test and a known, throwaway configuration. Values in
  the environment win (CI provides its own URLs); loggers stay silent unless a
  test opts in, so a failing assertion is not buried under request logs.
*/
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL ??= 'silent';
process.env.JWT_SECRET ??= 'test-secret-that-is-long-enough-to-pass';
process.env.DATABASE_URL ??= 'postgresql://dreamer:dreamer@localhost:57433/dreamer?pgbouncer=true';
process.env.REDIS_URL ??= 'redis://localhost:57379';
process.env.RUN_WORKERS ??= 'false';
process.env.DIRECT_URL ??= 'postgresql://dreamer:dreamer@localhost:57432/dreamer';
