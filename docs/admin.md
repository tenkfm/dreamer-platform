# Admin

AdminJS (as in Creogen) at `/admin`, mounted by `setupApp` before Nest's body parsers and
helmet (AdminJS parses its own forms and serves its own scripts).

- **Access**: a login with `ADMIN_BASIC_AUTH_USER` / `ADMIN_BASIC_AUTH_PASSWORD` (compared in
  constant time) and a session cookie (`dreamer_admin`, http-only, 8 hours) signed with
  `ADMIN_SESSION_SECRET`. Without all three the admin is not mounted at all. Sessions live in
  the API process memory - a restart signs the admin out.
- **People**: users (email, paywall variant, free interpretations used), subscriptions -
  read-only.
- **Dreams**: read-only, **without content**. A dream's text, notes and title (and an
  interpretation's content) are removed from every AdminJS response, including dreams pulled in
  as references - hiding a field in AdminJS only hides it on screen, so they are scrubbed from
  the JSON too. Dreams cannot be searched. Interpretations can be filtered by `safetyFlag`.
- **Reading a dream**: the "Read text" action opens `/admin/dream-text/:id`, which shows the
  text only for a safety-flagged dream (403 otherwise) and writes every opening to
  `admin_audit_log` (admin, action, dream id, time).
- **Library**: symbols can be created, edited, unpublished; every change refreshes the app's
  cached library answers.
- **AI**: usage rows (filter by user, kind, model, success), kie.ai tasks, and the "Cost report"
  action - `/admin/reports/ai-cost?from&to`: totals, cost per interpretation, cost per paying
  user (Gate 1), per day and kind, per user.
- **Audit**: RevenueCat events, account deletions, the admin audit log.

AdminJS ships as ES modules; the API loads it with a native dynamic `import()`. Its asset files
sit under `node_modules/.pnpm/`, which Express's `sendFile` refuses by default, so `mountAdmin`
serves AdminJS's asset list itself.
