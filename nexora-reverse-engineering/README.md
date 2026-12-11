# NEXORA Reverse Engineering Lab

Independent, read-only APK inspection core for NEXORA. The first milestone inventories Android manifest components and permissions, records SHA-256 provenance, compares two APK reports, and emits machine-readable evidence.

## Safety boundary

- APK bytes are treated as untrusted input. The analyzer never installs, launches, modifies, patches, or executes an APK.
- ZIP parsing is bounded by entry count and decompressed-size limits; encrypted and unsupported compression entries are rejected.
- Only `AndroidManifest.xml` is read from the APK in this milestone.
- Reports describe observed manifest facts. They do not claim that a component is exploitable or that an APK is safe.
- Dynamic analysis, signing-certificate verification, DEX analysis, native-library inspection, and remediation are explicitly out of scope.
- When embedded in NEXORA, file access and report persistence must be mediated by Permission Manager and Operation Gateway. This standalone library does not itself grant permissions.

## Requirements

Node.js 20+, no third-party runtime dependencies.

```bash
cd nexora-reverse-engineering
npm test
npm run check
node src/cli.js analyze ./sample.apk
node src/cli.js compare ./old.apk ./new.apk
```

Use `--out report.json` to write a report. Without it, JSON is written to stdout.

## Report contract

`nexora.apk-analysis.v1` contains:
- input filename, byte size, SHA-256 and analyzer version;
- package, version code/name, min/target SDK when present;
- activities, activity aliases, services, receivers, providers and instrumentation;
- declared permissions and requested permissions;
- evidence pointers to the manifest element and attributes used.

`nexora.apk-diff.v1` compares two analysis reports and lists package/version changes, component additions/removals/attribute changes, and permission additions/removals.

## Current limitations

The parser supports ZIP stored/deflate entries and Android binary XML string pools/start elements. It intentionally fails closed on unsupported ZIP layouts, encrypted entries, malformed manifests, or resource-reference values that cannot be resolved without Android resources. Version values are reported as encoded in the manifest; resource-backed labels and SDK aliases are not resolved. Reports should be reviewed before being used for a repair or compatibility decision.

## Integration sequence

1. Keep this package independently testable.
2. Add a NEXORA adapter that requests scoped read access through Permission Manager / Operation Gateway.
3. Store reports with immutable artifact hashes and audit references.
4. Add controlled DEX/ELF/resource analyzers as separate adapters.
5. Add UI only after report contracts and failure cases stabilize.
