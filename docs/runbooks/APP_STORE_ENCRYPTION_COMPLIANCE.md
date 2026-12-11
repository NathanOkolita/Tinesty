# App Store encryption compliance runbook

Use this runbook before Tinesty's first external TestFlight or App Store
submission and revisit it whenever cryptographic dependencies or distribution
territories change.

## Fixed technical facts

- The approved persistence dependency is `@capacitor-community/sqlite` 7.0.3.
- It links/bundles SQLCipher 4.10.0 even though Tinesty opens its database with
  `no-encryption`.
- HTTPS uses platform networking; Tinesty does not currently implement a
  proprietary encryption algorithm.
- The iOS plist intentionally has no encryption declaration until the
  submission-time determination is complete.

## Submission checklist

1. Record the exact app version/build, Git commit, Capacitor SQLite version,
   SQLCipher version, and intended App Store territories.
2. Confirm the code/dependency inventory has not added another cryptographic
   implementation.
3. In App Store Connect, have an Account Holder, Admin, or App Manager answer
   the current export-compliance questionnaire. Include the linked SQLCipher
   library; do not answer as though Tinesty uses only Apple OS cryptography.
4. If distributing in France, follow the documentation outcome shown by App
   Store Connect for externally supplied industry-standard encryption.
5. Save the questionnaire outcome and any approved documentation/code in the
   publisher's private compliance records. Do not commit private filings,
   account data, or credentials.
6. Only after the determination, set `ITSAppUsesNonExemptEncryption` to the
   supported answer. If Apple supplies an export compliance code, add
   `ITSEncryptionExportComplianceCode` as instructed.
7. Rebuild and inspect the archived app's effective `Info.plist`; verify the
   TestFlight build does not show an unintended Missing Compliance state.
8. Determine and calendar any required US year-end self-classification report.
9. Record completion in the release evidence before store submission.

## Reopen this decision when

- Capacitor SQLite or SQLCipher is added, removed, or upgraded;
- local database encryption is enabled;
- a custom cryptographic feature is added;
- distribution territories change; or
- Apple or applicable export rules change.

Primary Apple references are preserved in
`docs/migration/GATE_1_APP_STORE_ENCRYPTION_REVIEW.md`. This runbook is an
engineering control, not legal advice.
