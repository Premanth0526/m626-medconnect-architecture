# ADR-004: RabbitMQ for asynchronous domain events

- **Status:** Accepted
- **Context:** Notification delivery should not block appointment and clinical-record transactions.
- **Decision:** Publish domain events to RabbitMQ and process SMS/email notifications in a separate worker.
- **Trade-offs:** Asynchronous messaging improves decoupling and resilience but introduces eventual consistency, retries, dead-letter handling and idempotency requirements.
- **Prototype note:** The API publishes events to a RabbitMQ queue. A production worker, retry policy and dead-letter queue remain implementation tasks.
