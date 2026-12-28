CREATE TABLE IF NOT EXISTS demo_workspaces (
    workspace_key varchar(64) PRIMARY KEY,
    revision bigint NOT NULL CHECK (revision > 0),
    snapshot text NOT NULL
);
