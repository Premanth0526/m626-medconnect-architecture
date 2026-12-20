# ADR-001: Modular microservices over a monolithic architecture

- **Status:** Accepted
- **Context:** Scheduling spikes and real-time consultation signalling have different scaling and availability characteristics from clinical record storage.
- **Decision:** Use domain-aligned services communicating synchronously through REST/gRPC and asynchronously through RabbitMQ.
- **Trade-offs:** Microservices increase operational complexity, distributed tracing overhead and eventual-consistency concerns. They provide independent horizontal scalability and fault isolation.
- **Prototype note:** The supplied runnable code is a compact API prototype that groups the domain routes in one deployable service. The diagram documents the intended service boundaries for decomposition.
