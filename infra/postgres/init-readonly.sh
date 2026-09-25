#!/bin/sh
# A read-only role for poking at the data while debugging - psql, TablePlus,
# a quick report - without any chance of writing to it by accident.
#
# Runs once, when the data volume is first created (docker-entrypoint-initdb.d).
# The password comes from the environment and has a dev-only default: this role
# exists on local and CI databases, never on production, which gets its own
# grants from deploy/.
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<SQL
CREATE ROLE dreamer_readonly WITH LOGIN PASSWORD '${READONLY_PASSWORD:-readonly}';
GRANT CONNECT ON DATABASE ${POSTGRES_DB} TO dreamer_readonly;
GRANT USAGE ON SCHEMA public TO dreamer_readonly;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO dreamer_readonly;
-- Tables created later by migrations (as the owner role) are readable too.
ALTER DEFAULT PRIVILEGES FOR ROLE ${POSTGRES_USER} IN SCHEMA public GRANT SELECT ON TABLES TO dreamer_readonly;
SQL
