/*
  The API contract of the platform (docs/02-api-overview): what the NestJS API
  validates and answers, and what openapi.yaml is generated from. Kept apart
  from the web app's phase-1 view models at the package root.
*/
export * from './errors';
export * from './health';
