# Family safety SMS and background matching

## Encryption

Family relationship labels, safety check-in details, SMS bodies and phone
numbers, and USSD session data are encrypted with
`MEDICAL_RECORDS_ENCRYPTION_KEY`. Configure a canonical Base64 encoding of 32
cryptographically random bytes in both Vercel Production and Preview, using a
different key for each environment. Keep recoverable copies in an approved
secrets manager. Do not rotate a key until stored data has been re-encrypted
with a controlled key-rotation procedure.

Generate a key with:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

## Twilio

Configure these Vercel variables separately for Production and Preview:

- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_PHONE_NUMBER` (the outbound sender in E.164 format)

For inbound check-ins, configure the Twilio number's **A message comes in**
webhook as `POST` with form-encoded data. Production URL:

```text
https://kindred-psi-lyart.vercel.app/api/family-reunification/sms
```

Use the corresponding stable Preview deployment URL for Preview traffic. Do not
configure a URL that redirects; Twilio signature verification uses the exact
request URL. Twilio must include `From`, `Body`, and `MessageSid` (or `SmsSid`).
The webhook validates `X-Twilio-Signature` and deduplicates persisted check-ins
by the provider message ID.

Outbound SMS is submitted through the authenticated `send-sms` tier action. It
requires an `idempotency-key` header, an enabled `tier_5_sms_ussd` feature flag,
and an authenticated admin or moderator.

## Inngest

Set these variables in the matching Vercel environment using keys from the
corresponding Inngest environment:

- `INNGEST_EVENT_KEY` for sending events
- `INNGEST_SIGNING_KEY` for validating Inngest requests

Register each deployment's `/api/inngest` endpoint with Inngest. Production:

```text
https://kindred-psi-lyart.vercel.app/api/inngest
```

Register the stable Preview deployment separately with Preview's Inngest
environment. The endpoint exposes the supply matcher and bulk-SMS functions.
Supply listings enqueue matching automatically. Bulk SMS delivery counts
provider-level failures and retries failed recipients with bounded exponential
backoff. Until both `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` are present,
the endpoint returns a request-ID-bearing `503` instead of attempting to serve
with incomplete configuration.
