# Security Specification — BachatFirm Ledger

## 1. Data Invariants
1. Every `Firm` belongs to a single verified `ownerId` matching `request.auth.uid` on create and remains immutable thereafter.
2. Every `Member` belongs to an existing parent `Firm`, carries the parent's `ownerId`, and isolates optional `phone` PII so only the firm owner or admin can read/list/write member records.
3. Every `Transaction` belongs to an existing parent `Firm` AND references an existing `Member` within that same firm (`exists()` check on create).
4. Financial transaction amounts must be strictly positive (`amount > 0 && amount <= 10000000`) and immutable after creation; corrections use soft voiding (`status: 'completed' -> 'voided'`).
5. Once a transaction reaches terminal state `status == 'voided'`, non-admin users cannot reactivate or modify it.
6. All `createdAt` and `updatedAt` fields must equal `request.time` (server timestamp). Client-forged timestamps are rejected.
7. List queries enforce `resource.data.ownerId == request.auth.uid || isAdmin()` at the rule layer so client bypasses cannot scrape another firm's records.
8. Admin elevation (`sandipnikum23@gmail.com`) strictly requires `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Firm Create**: Setting `ownerId` to another user's UID -> DENIED.
2. **Email Spoofing for Admin**: Claiming `email: 'sandipnikum23@gmail.com'` with `email_verified: false` -> DENIED.
3. **Shadow Field Injection on Transaction**: Adding `isApproved: true` beyond allowed keys -> DENIED.
4. **Negative Withdrawal / Zero Amount**: Creating a transaction with `amount: -5000` or `0` -> DENIED.
5. **Orphaned Transaction**: Creating a transaction referencing a non-existent `memberId` -> DENIED.
6. **Cross-Tenant PII Read**: Authenticated user B attempting `get` or `list` on user A's `firms/{firmId}/members` -> DENIED.
7. **ID Poisoning**: Creating a document with a 500-character ID or invalid characters (`../hack`) -> DENIED.
8. **Value Poisoning on Update**: Updating `note` to a 5,000-character string -> DENIED.
9. **Terminal State Reversal**: Updating a `voided` transaction back to `completed` -> DENIED.
10. **Immutable Amount Tampering**: Updating a completed transaction's `amount` or `type` -> DENIED.
11. **Client-Forged Timestamp**: Sending `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` -> DENIED.
12. **Blanket List Query Scraping**: Listing `/firms` or `/firms/{id}/transactions` without `where('ownerId', '==', auth.uid)` -> DENIED.
