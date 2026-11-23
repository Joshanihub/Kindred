# Legal Aid Privacy Design

**Status: Public-only v1 approved by owner on 2026-11-23. Private case intake
remains blocked pending legal-counsel retention guidance.**

Migration `0023_legal_aid_public_resources.sql` is applied to the guarded dev
branch `ep-twilight-cell-bao279w2`; both tables have RLS enabled and grants for
`accord_local_dev` were verified. No Production migration or deployment was
performed.

## Scope

The legacy Legal Aid feature combined a professional directory, public legal
resources, private case intake, lawyer assignment, and arbitrary document URLs.
Those are different privacy classes and must not be restored as one endpoint.

Approved staged scope:

1. Public legal resources that have an identified source, jurisdiction,
   language, reviewer, review date, and plain-language disclaimer.
2. A public directory of verified professionals containing only approved
   professional metadata: specialization, country of practice, spoken
   languages, and whether pro bono service is offered.
3. No case intake or case management in v1. Revisit only after legal counsel
  defines retention and the owner approves the separate case-data controls.

The first release must not include case-document uploads, document URLs,
attachments, public case summaries, success rates, phone numbers, or email
addresses. Directory listings require an explicit public-profile consent
timestamp. Professionals are added as unverified drafts and published only
after a different moderator or administrator records offline verification; no
license number or verification evidence is stored. An optional external
contact URL may be displayed only with the same explicit consent. The directory
must not imply that listing or verification guarantees an outcome or creates an
attorney-client relationship.

## Data Classification

| Data | Classification | Proposed handling |
|---|---|---|
| Approved legal resources | Public | Publish only after review; retain source and review metadata |
| Professional display name, specialization, practice country, languages, pro bono status, optional external contact URL | Public professional data | Publish only after explicit consent and separate moderator/admin verification |
| License number and verification evidence | Not stored | Verify outside the application; retain only verifier and verification timestamp |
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
content. No retention period is selected by this design.

## User-Facing Safeguards

- Explain that the service is not emergency response and is not legal advice.
- State what is shared with a selected professional before the user confirms.
- Allow the user to withdraw an unaccepted request and revoke an assignment,
  subject to the approved retention policy.
- Show jurisdiction and resource review date so users can assess currency.
- Do not promise confidentiality beyond the actual access, retention, and
  legal-disclosure controls approved for the service.

## Case Intake Gate

Owner decisions recorded for future case design:

- Case retention: wait for legal counsel; case intake remains disabled.
- Staff access: if cases are later approved, use audited, time-limited
  break-glass access with a captured reason and review.
- Encryption: if cases are later approved, use a dedicated legal key separate
  from medical/family data, with an approved recovery and rotation owner.
- Attachments: disabled for the initial public-only release.

The public directory uses explicit profile consent and a second-person
moderator/admin verification step. Public resources require a source and a
second-person review before publication. Case tables, case APIs, and case UI
must not be added until legal counsel provides retention guidance and the owner
approves the resulting design. Do not run these migrations in Production
without separate explicit authorization.