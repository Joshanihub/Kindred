---
description: Secure credential handling for TypeScript projects
applyTo: "**/*.ts,**/*.tsx,**/*.js"
---
# Credential Storage Rules

## Core Principles
- Never hardcode credentials such as API keys, secrets, passwords, tokens, or private URLs in source code.
- Secrets must never appear in committed files, build artifacts, or frontend-accessible code.
- Access credentials through environment variables such as `process.env.VAR_NAME`.
- Never use encoding, obfuscation, or comments as a security mechanism.
- Never log credentials or include them in error messages.

## Environment Variables
- Environment variables are preferred for secrets.
- Local development may use `.env` files, which must be excluded from version control.
- Production environments must use platform-provided secret management.

## Repository Hygiene
- `.env` files must remain ignored by git.
- Provide `.env.example` with variable names and empty values only; never include real credentials.