# Bootstrap locator maintenance (private operator runtime)

The configured bootstrap path is a locator, not a proof of canonical freshness. Do not select a Head, Body or Footer by highest filename version.

## Mandatory relocation checklist

Whenever a bootstrap or related source is moved or renamed:

1. Verify the destination in the intended operator's exact authorized storage root, and preserve rollback evidence.
2. Update the environment-specific `NYX_BOOTSTRAP_PATH` in the authoritative deployment configuration before cutover. Check its deployment/config bridge so a later release cannot restore the old path. Review `NYX_INIT_AREA`, `NYX_CLI_MIRROR_PATH`, `NYX_NORMAL_PATHS_PATH`, and `NYX_DEEP_PATHS_PATH` if affected. Do not copy private operator settings into a public-tenant runtime.
3. Read back the configured locator bytes and verify the referenced current canonical Footer, its Head and Body lineage, manifests and hashes under the current canonical governance. Update the locator's contents when a canonical promotion changes these references; leave it unchanged for an unpromoted candidate. Verify CLI/profile compatibility and required source routes.
4. Run the private operator head-status diagnostic after deployment/config reload; compare reported versions and hashes with the independently verified canonical references. A bootstrap-pointer-only result does not prove newest valid Footer.
5. Run authorized isolated initialization and verify the receipt. Record configuration and source readback; keep the prior config and locator recoverable until verification succeeds.

Prefer an intentionally stable, non-versioned locator path whose contents are updated at canonical promotion rather than moving the locator on every release. If relocation is unavoidable, the configuration update and verification are part of the same change, not a follow-up task. Never fall back to an old locator after an error.

## Diagnostic contract

- `NYX_BOOTSTRAP_PATH_NOT_CONFIGURED`: no configured locator.
- `BOOTSTRAP_CONFIG_INVALID`: unsafe or invalid configured reference.
- `BOOTSTRAP_PATH_NOT_FOUND`: exact lookup indicates absence.
- `BOOTSTRAP_READ_FAILED`: lookup, access, size or transient failure; absence is not established.
- `BOOTSTRAP_JSON_INVALID`: bytes are not valid JSON.
- `BOOTSTRAP_SCHEMA_INVALID`: decoded JSON is not the supported locator schema.

These codes never expose raw provider errors. A valid locator alone does not certify canonical freshness. Do not treat successful bootstrap parsing as authorization for public tenants.
