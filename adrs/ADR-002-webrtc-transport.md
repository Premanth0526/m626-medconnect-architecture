# ADR-002: WebRTC for real-time consultation media

- **Status:** Proposed
- **Context:** Clinicians and patients need browser-based audio/video consultation with low latency.
- **Decision:** Use WebRTC for media transport, with geographically distributed STUN/TURN infrastructure and a signalling service to exchange session information.
- **Trade-offs:** Peer-to-peer paths can reduce latency and media-server costs, while TURN relays improve connectivity at additional bandwidth and operating cost.
- **Prototype note:** This repository includes the consultation lifecycle API and a demo room identifier only. It does not implement live WebRTC media, TURN credentials or secure room tokens.
