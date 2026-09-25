/*
  Tests run with NODE_ENV=test. Loggers stay quiet unless a test opts in, so a
  failing assertion is not buried under request logs.
*/
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL ??= 'silent';
