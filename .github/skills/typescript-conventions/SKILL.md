---
name: typescript-conventions
description: Apply pragmatic TypeScript conventions centered on readability, safety, and testability. Use when writing, refactoring, or reviewing TypeScript/TSX, designing types/APIs, or resolving type errors.
---

# TypeScript Conventions

- Match nearby repository style and tooling.
- Be explicit at I/O, environment, and API boundaries.
- Model domain states with simple, communicative types.
- Treat untrusted input as `unknown` and validate/narrow it.
- Avoid unsafe assertions and silent error swallowing.
- Keep core logic deterministic and isolate side effects where practical.
- Prefer readability over clever type constructions.