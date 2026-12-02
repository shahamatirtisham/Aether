-- bismillah

-- initial sutdent management schema

CREATE SCHEMA aether AUTHORIZATION aether_owner;
REVOKE ALL ON SCHEMA aether FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE aether_owner
    REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- If not already provisioned by approved bootstrap:
-- overlap check basically 
CREATE EXTENSION btree_gist WITH SCHEMA aether;