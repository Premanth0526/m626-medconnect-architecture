# ADR-003: Shared PostgreSQL database with row-level multi-tenancy

- **Status:** Accepted
- **Context:** The platform must isolate clinic data while onboarding many small clinics without provisioning a separate database for each clinic.
- **Decision:** Use a shared PostgreSQL cluster with mandatory `clinic_id` columns and PostgreSQL Row-Level Security (RLS) policies.
- **Trade-offs:** Dedicated databases can provide stronger physical isolation but increase cost, operational burden and migration overhead.
- **Prototype note:** SQL policies are included as an architecture example. The local demo uses a simplified API tenant header and a database owner connection; this is not a production security boundary. Production should use a restricted database role, set tenant context transactionally, and verify isolation with automated security tests.
