/*
  View models of the phase-1 web app (apps/web, running on mocks), as the web
  design handoff described them. They predate the platform API contract at the
  package root and differ from it (upper-case enums, Stripe plans, cookie
  sessions); BE-14 moves the web app onto the root contract and retires this
  module. Nothing in apps/api may import from here.
*/
export * from './enums';
export * from './schemas';
export * from './limits';
export * from './plans';
export * from './access';
export * from './lens';
export * from './insights';
export * from './library';
