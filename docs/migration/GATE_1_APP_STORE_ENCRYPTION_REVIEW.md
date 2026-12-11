# Gate 1 app-store encryption review

Date: 2026-12-10

Branch: `codex/migrate-word-slide-baseline`

Result: **Architecture direction approved; submission-time export determination remains**

## Current implementation

- Tinesty opens its local database with `no-encryption`; application data is
  not encrypted by the SQLite configuration.
- `@capacitor-community/sqlite` 7.0.3 nevertheless links SQLCipher 4.10.0 on
  iOS and bundles SQLCipher on Android.
- The plugin's own README states that it uses SQLCipher even for unencrypted
  databases and calls out encryption-export obligations.
- Tinesty application code does not implement another custom or proprietary
  cryptographic algorithm. Normal HTTPS transport uses platform networking.
- The iOS `Info.plist` currently omits
  `ITSAppUsesNonExemptEncryption`, so App Store Connect will ask the export-
  compliance questions for an uploaded build.

## Apple guidance applied

Apple states that the declaration covers the app **and linked third-party
libraries**. `ITSAppUsesNonExemptEncryption = NO` is appropriate only when the
app and those libraries use no encryption or only encryption exempt from
export-documentation requirements. Apple also distinguishes operating-system
cryptography from an industry-standard algorithm supplied outside the OS and
notes that exempt encryption may still require a year-end US self-
classification report.

Primary references:

- [Apple: ITSAppUsesNonExemptEncryption](https://developer.apple.com/documentation/bundleresources/information-property-list/itsappusesnonexemptencryption)
- [Apple: Complying with Encryption Export Regulations](https://developer.apple.com/documentation/security/complying-with-encryption-export-regulations)
- [Apple: Overview of export compliance](https://developer.apple.com/help/app-store-connect/manage-app-information/overview-of-export-compliance)
- [Apple: Export compliance documentation for encryption](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption/)

## Conservative release path

1. Keep the plist key absent during development rather than asserting an
   unreviewed classification.
2. Before the first TestFlight/App Store submission, the Account Holder or App
   Manager answers App Store Connect's current questionnaire with the bundled
   SQLCipher library in scope, even though Tinesty opens an unencrypted DB.
3. Determine intended distribution territories, especially France, because
   Apple currently distinguishes documentation for externally supplied
   industry-standard encryption there.
4. Record the resulting exemption/documentation determination and any Apple-
   supplied compliance code in release records.
5. Add `ITSAppUsesNonExemptEncryption` (and, if Apple supplies one,
   `ITSEncryptionExportComplianceCode`) only after that determination.
6. Track any annual US self-classification obligation with the publisher's
   release-compliance checklist.

This is a release-compliance determination, not legal advice. Little Oak
Mountain LLC remains responsible for the filing and territory decisions.

## Approved direction

On 2026-12-10 the owner accepted the recommendation to:

- retain the verified Capacitor SQLite/SQLCipher foundation;
- complete the standard-encryption export determination and any required
  reporting before store submission; and
- avoid a custom plain-SQLite bridge and its migration/retesting cost.

The remaining work is an operational release gate, not an architecture choice.
Follow `docs/runbooks/APP_STORE_ENCRYPTION_COMPLIANCE.md` before uploading the
first external TestFlight or App Store build.

No plist, dependency, database, device data, AWS resource, or deployed service
was changed by this review.
