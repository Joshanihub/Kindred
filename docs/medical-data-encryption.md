# Medical data encryption operations

`MEDICAL_RECORDS_ENCRYPTION_KEY` must be the canonical standard Base64 encoding
of exactly 32 random bytes. Generate it on a trusted workstation with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Configure a different value in Vercel Production and Preview. Do not commit the
value, place it in logs or tickets, or reuse it for another environment. Keep
an access-controlled recovery copy in the organization-approved secrets
manager. The application rejects missing, malformed, non-canonical, and
wrong-length values.

Medical records and history are encrypted with AES-256-GCM. The database stores
only ciphertext, a keyed HMAC, and a key identifier; authorization grants,
record ownership, timestamps, and opaque identifiers remain queryable metadata.
The medical API returns a generic `503` while the key is unavailable or invalid.

The application cannot recover ciphertext without its original key. Restore the
exact environment key from the approved recovery copy before restoring a
database backup. Do not replace the key as a troubleshooting step: this release
does not support transparent multi-key decryption or in-place key rotation.
Any future rotation must re-encrypt all affected medical and family payloads,
verify the new ciphertext, and retain a tested recovery copy before retiring the
old key.

The rollback SQL for migration `0014` drops the new medical tables and their
data. It is intentionally not automated; require explicit approval and preserve
any data before running it.
