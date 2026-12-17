# Gate 3 library artwork and build-origin recovery

Date: 2026-12-15

## Incident

Two local repositories were mounted at the same internal container path. A
native update was mistakenly produced from the historical Word Slide recovery
workspace, temporarily replacing the approved Tinesty shell on test devices.
No Tinesty source, game state, or approved decision was deleted.

## Recovery

- Retain `/Users/nokolita/development/tinesty` as the sole authoritative source.
- Preserve `AppShell`, its Matches/Friends/Trophies/Settings navigation, the
  approved compact library, and all game routes.
- Replace only the approved Busted, Transport Tinesty, and Run Down PNGs.
- Protect those exact PNG bytes with SHA-256 tests.
- Require the authoritative repository marker, approved shell, approved
  library contract, and bundled origin marker before `mobile:sync` or
  `cap:sync` can run.
- Verify `tinesty-build-origin.txt` and the three artwork digests inside both
  native bundles before installation.

## Verification and device recovery

- The authoritative-origin guard passed before synchronization and again from
  the root and web mobile scripts.
- The complete web engine suite passed: 403 tests, zero failures.
- Web lint and the 20-route production build passed.
- Capacitor synchronized the same verified export into Android and iOS.
- Android assembled successfully, and the final APK contained the expected
  origin marker plus all three approved artwork digests. It installed and
  launched on the connected Pixel 10 Pro XL.
- iOS built successfully with development signing, and the final `App.app`
  contained the same expected origin marker and artwork digests. It installed
  on the connected iPad through its USB identifier. The later remote-launch
  request timed out in Apple device services, so opening the installed app on
  the iPad remains a manual device action rather than an installation failure.

The installed builds therefore come from the authoritative Tinesty repository,
retain the approved library/navigation shell, and contain the approved Busted,
Transport Tinesty, and Run Down art.

## Rollback

Restore the three prior PNGs, remove the build-origin script/markers, and
restore the two package scripts. No gameplay, persistence, API, schema, or AWS
change is involved.
