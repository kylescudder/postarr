-- Run once, by hand, on the existing sortarr-db service (see README.md).
-- Mirrors the Sortarr and Trackarr roles: marquee_owner owns the database and runs
-- migrations (the marquee-migrate one-shot); marquee_runtime, used by the
-- app, can only read and write rows, with no DDL or migration-journal access.
-- Passwords are read from the environment, so they never appear in a command
-- line or in this file.
\set ON_ERROR_STOP on
\getenv owner_password MARQUEE_DB_OWNER_PASSWORD
\getenv runtime_password MARQUEE_DB_RUNTIME_PASSWORD
\if :{?owner_password}
\else
  \echo 'MARQUEE_DB_OWNER_PASSWORD is not set; nothing was created.'
  \quit
\endif
\if :{?runtime_password}
\else
  \echo 'MARQUEE_DB_RUNTIME_PASSWORD is not set; nothing was created.'
  \quit
\endif
CREATE ROLE marquee_owner LOGIN PASSWORD :'owner_password';
CREATE ROLE marquee_runtime LOGIN PASSWORD :'runtime_password' CONNECTION LIMIT 8;
CREATE DATABASE marquee OWNER marquee_owner;
REVOKE ALL ON DATABASE marquee FROM PUBLIC;
GRANT CONNECT ON DATABASE marquee TO marquee_owner, marquee_runtime;
\connect marquee
ALTER SCHEMA public OWNER TO marquee_owner;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO marquee_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE marquee_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO marquee_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE marquee_owner IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO marquee_runtime;
