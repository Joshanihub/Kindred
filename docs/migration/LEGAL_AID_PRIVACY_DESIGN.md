# Legal Aid Privacy Design

**Status: Draft for owner and legal review. Do not implement case storage or
apply a migration until this design is approved.**

## Scope

The legacy Legal Aid feature combined a professional directory, public legal
resources, private case intake, lawyer assignment, and arbitrary document URLs.
Those are different privacy classes and must not be restored as one endpoint.

Proposed staged scope:

1. Public legal resources that have an identified source, jurisdiction,
   language, reviewer, review date, and plain-language disclaimer.
2. A public directory of verified professionals containing only approved
   professional metadata: specialization, country of practice, spoken
   languages, and whether pro bono service is offered.
3. Case intake and case management only after the owner approves the retention,
   encryption, assignment, and access-review decisions below.

The first release must not include case-document uploads, document URLs,
attachments, public case summaries, success rates, or unrestricted contact
details. The directory must not imply that listing or verification guarantees
an outcome or creates an attorney-client relationship.

## Data Classification

| Data | Classification | Proposed handling |
|---|---|---|
| Approved legal resources | Public | Publish only after review; retain source and review metadata |
| Professional specialization, practice country, languages, pro bono status | Public professional data | Publish only verified fields approved by the professional |
| License number and verification evidence | Restricted | Do not expose publicly; verify outside the public directory and store only the minimum audit result |
| Case category, jurisdiction, urgency, narrative, contact preferences | Highly sensitive | Keep out of logs and analytics; encrypt as one case payload if case intake is approved |
| Assignment and access events | Restricted metadata | Record actor, case ID, event, timestamp, and reason; never copy case narrative into the audit record |

## Proposed Case Access

- Every case is private by default and has exactly one client owner.
- A professional gains access only after the client selects that professional
  and confirms the share action. Assignment changes are explicit and audited.
- RLS and application predicates both enforce owner or active-assignee access.
- Platform moderators and administrators do not receive routine case-content
  access. Any emergency/break-glass access requires a separate approved
  mechanism, reason capture, time limit, and audit review.
- No case data is returned in directory or public-resource queries.
- Do not use global SQL clients for case reads or writes; all case operations
  use explicit `withUserContext` and parameterized SQL.

## Encryption And Secrets

- Do not reuse `MEDICAL_RECORDS_ENCRYPTION_KEY` for legal case payloads.
- Before case intake, create a dedicated `LEGAL_AID_ENCRYPTION_KEY` with a
  documented recovery and rotation plan. Use authenticated encryption and
  store only ciphertext, a keyed integrity value, and a key version alongside
  opaque identifiers and the minimum authorization metadata.
- Never log plaintext, document URLs, contact details, or request bodies.
- Case attachments are out of scope until storage encryption, access-bound
  download, malware scanning, retention, and deletion are separately approved.

## Retention And User Controls

Retention is unresolved and must be approved with legal counsel before case
intake. Candidate policies to evaluate are:

- Delete case content a defined period after closure, subject to a legal hold;
  or
- Retain until the client requests deletion, with a documented legal-hold
  exception and periodic access review.

The implementation must define user export/deletion behavior, legal holds,
backup expiry, account deletion, and assignment revocation before storing case
content. No retention period is selected by this draft.

## User-Facing Safeguards

- Explain that the service is not emergency response and is not legal advice.
- State what is shared with a selected professional before the user confirms.
- Allow the user to withdraw an unaccepted request and revoke an assignment,
  subject to the approved retention policy.
- Show jurisdiction and resource review date so users can assess currency.
- Do not promise confidentiality beyond the actual access, retention, and
  legal-disclosure controls approved for the service.

## Required Approval Before Case Implementation

1. Confirm whether the initial release includes only public resources and a
   verified directory, or also private case intake.
2. Approve a case-retention policy and legal-hold exception after legal review.
3. Approve who may verify professionals and what evidence is retained.
4. Approve the dedicated encryption-key operations and recovery owner.
5. Approve whether any staff break-glass access is permitted.
6. Approve that attachments remain disabled for the initial release.

After approval, implement the public directory/resources separately from case
intake, add migrations and rollback scripts, enforce RLS, and run isolation
tests against a guarded Neon development branch. Do not run these migrations in
Production without separate explicit authorization.