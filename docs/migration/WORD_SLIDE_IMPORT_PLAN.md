# Gate 0B Word Slide source-import plan

Date: 2026-12-10  
Status: **Approved and imported; destination verification complete**

## Purpose

This gate defines the exact, non-destructive source snapshot that may be imported from the existing Word Slide working tree into the Tinesty repository. The source directory remains the recovery copy. No application file is copied by this document, and no build, test, dependency installation, deployment, or AWS action is authorized.

The source repository has no commits locally and its configured origin has no refs. Therefore there is no application Git history to merge. If approved, the listed files will be imported as one provenance commit on `codex/migrate-word-slide-baseline`, after which Gate 0C will establish the executable baseline.

## Exact included set

The machine-readable manifest is [word-slide-import-manifest.tsv](word-slide-import-manifest.tsv). It lists exactly **240 files** totaling **92,075,515 bytes** (about **87.8 MiB**). Every row contains the SHA-256 digest, byte size, source-relative path, and intended destination-relative path.

Included categories:

- root workspace manifests and safe examples: `.env.example`, `package.json`, `package-lock.json`, and `docker-compose.yml`;
- local development configuration in `.devcontainer`;
- GitHub issue and pull-request templates;
- authored Go API source, migrations, tests, dictionaries, and module metadata under `apps/api`;
- authored Next.js/Capacitor client source, tests, public runtime assets, Android/iOS project source, app icons, splash assets, dictionaries, and licensed audio under `apps/web`;
- local configuration examples and helper scripts under `config` and `scripts`;
- the superseded AWS/Kubernetes scaffold, moved to guarded legacy destinations for provenance rather than left executable in the active infrastructure path.

## Destination exceptions

Most files retain their source-relative path. Only superseded infrastructure is relocated:

- `infra/aws/k3s-test/**` → `infra/legacy/aws/k3s-test-2026-12-09/**`
- `k8s/**` → `infra/legacy/k8s-word-slide/**`

The legacy destination will receive a guard README during import stating that it is historical, conflicts with INF-001–029, and must not be deployed.

The target repository's existing `AGENTS.md`, `README.md`, authoritative `docs/**`, and Git history remain in place. The old Word Slide versions were already recovered under `docs/source` where appropriate.

## Explicit exclusions

Anything absent from the manifest is excluded. In particular:

- source Git metadata, `.codex-attachments/**`, screenshots, and conversation artifacts;
- all `node_modules/**`, Next.js `.next/**`, static `out/**`, and generic native `build/**` products;
- Android `.gradle/**`, `.idea/**`, `local.properties`, generated Capacitor plugin projects, and generated `app/src/main/assets/public/**`;
- iOS `Pods/**`, `DerivedData/**`, `SignedDerivedData/**`, generated Capacitor plugin projects, `xcuserdata/**`, and generated `App/App/public/**`;
- real `.env` files, credentials, tokens, signing/provisioning artifacts, and local secret material; only named `.env.example` files are included;
- root `AGENTS.md`, `README.md`, `ROADMAP.md`, `docs/**`, and `exports/**`, because authority and historical documents were handled in Gate 0A;
- `tmp/**` and all other files not explicitly enumerated.

Representative excluded generated data is approximately 2.0 GiB before filesystem overhead, including dependency directories, duplicated native web bundles, compiler caches, Pods, and native build products. The original 3.0 GiB recovery directory remains untouched.

## Security and integrity checks

- Candidate filenames were inspected for private keys, credentials, signing files, and local configuration. The only secret-related filename is `scripts/local/create-s3-secret.sh`, which is a source helper and contains no credential value.
- Candidate text was scanned for AWS access-key forms and common PEM private-key headers; no matches were found.
- Each included file is content-addressed in the manifest. Import verification must recompute every SHA-256 digest before the provenance commit.
- The target `.gitignore` will be constructed deliberately during import. It must track Android/iOS source while excluding only generated native output and local configuration.

## Known architectural conflicts retained only for baseline recovery

The manifest intentionally preserves currently working source even where later specifications supersede it:

- localStorage persistence remains until the SQLite foundation replaces it;
- the Transport Go/WebAssembly proof remains only to preserve the current baseline; the approved target is independent TypeScript and Go engines without WebAssembly;
- legacy hosted-web artifacts in source/config remain subject to the native-only/API-only target;
- old executable infrastructure is quarantined under `infra/legacy` and is not an approved deployment design.

These are migration inputs, not new architectural approvals.

## Approval boundary and next action

The owner approved this manifest on 2026-12-10. The resulting provenance import was limited to:

1. copying the exact manifest set to the listed destinations;
2. adding the guarded legacy-infrastructure README and a corrected target `.gitignore`;
3. verifying source/destination hashes and committing one provenance baseline.

It does not authorize behavior changes, dependency upgrades, gameplay implementation, AWS activity, infrastructure deployment, or store distribution. See [WORD_SLIDE_IMPORT_RESULT.md](WORD_SLIDE_IMPORT_RESULT.md) for verification evidence. Gate 0C baseline builds and tests remain a separate gate.
