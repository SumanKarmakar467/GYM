# Migration and provisioning

Run management commands from server in a private terminal. No management command runs during server startup. Use separate credentials and databases for staging and production.

## Backup and restore

1. Pause writes. Record the deployed revision, database name, document counts, indexes and account IDs. Prefer an encrypted Atlas snapshot and a tested point-in-time recovery process.
2. For a quiescent deployment with MongoDB Database Tools, use a protected configuration file outside Git containing the URI and credentials. Run `mongodump --config=backup.yml --db=gymforge --archive=gymforge.archive --gzip`. Store the archive encrypted with restricted access.
3. Restore into an empty isolated destination using `mongorestore --config=restore.yml --archive=gymforge.archive --gzip --nsFrom="gymforge.*" --nsTo="gymforge_verify.*"`. Compare counts, unique indexes, sample IDs, customer histories and ledger totals. Never restore over live records. For rollback, pause writes and switch to a verified restored database after reconciling any intervening writes.
4. Existing local JSON is independent of MongoDB. Preserve a private encrypted copy separately. This migration never imports, changes or deletes those files. Reconcile any historical fallback records manually before cutover.

## Role migration

Set MONGO_URI and MONGO_DB_NAME explicitly. Run `npm run migrate` to preview. The CLI disables automatic index and collection creation. It reports legacy customer count and mapped and unmapped admin IDs. Unmapped admins remain unchanged and cannot sign in.

Independently verify each owner's identity and gym. Set OWNER_MAP_FILE to an absolute private JSON path outside the repository. Each key must be the exact legacy admin ObjectId. Example shape follows.

```json
{
  "0123456789abcdef01234567": {
    "verified": true,
    "email": "verified-owner@example.org",
    "gymName": "Verified gym"
  }
}
```

Review another dry run. Only after a successful restore rehearsal and explicit approval, set BACKUP_CONFIRMED=true for that one invocation and run `npm run migrate:apply`. Unset confirmation immediately. Repeat the dry run. Each change is transactional, role-conditional and audited. Existing IDs, profiles, hashes and histories remain in place. Legacy user becomes customer without automatic gym enrollment. Mapped admins get their own gym. Confirm that the mapping corresponds to that ownership model before execution.

## Initial owner and invitations

Set FRONTEND_URL, OWNER_BOOTSTRAP_EMAIL and GYM_NAME. Run `npm run bootstrap:owner` once in a private terminal with logging disabled. Open the returned setup link privately. The secret is in the URL fragment, expires after 24 hours and is stored as a digest. Set a password of at least 12 characters within bcrypt's 72-byte limit. Sign in at /login. Re-running replaces a pending link without duplicating the account. Existing active owners with credentials remain unchanged. A mapped owner without a password or provider can use this command to set up credentials. Existing non-owner accounts are never promoted by bootstrap.

From Owner / Trainers or Customers, enter the recipient name and email. Share the single-use link through a verified private channel. Reissuing a pending link invalidates the previous one. Existing independent accounts cannot be silently claimed or merged. Once activated, assign a customer under Trainer assignments. Sharing is controlled by the customer under Progress, Trainer or Profile.
