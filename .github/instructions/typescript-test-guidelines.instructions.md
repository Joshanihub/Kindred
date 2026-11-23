---
description: Require automated tests for every TypeScript change (TDD)
applyTo: "**/*.ts,**/*.tsx"
---
# Automated Tests Required (TypeScript)

For any new or updated TypeScript implementation, add or update executable automated tests.

## Requirements

- Use the project's existing test framework (Vitest).
- Place tests alongside code or under the established `tests/` directory.
- Mock external dependencies by default; avoid real network, filesystem, clock, or environment dependencies unless explicitly requested.

## Coverage

Automated tests should cover happy paths, boundaries, invalid inputs, failures, and regressions relevant to the change.

## External Dependencies

External APIs and services must be mocked or stubbed by default. Integration tests must be explicitly requested or guarded by environment flags.

## Clarity

When requirements are unclear, ask a targeted question instead of inventing behavior. Tests must be deterministic and readable.