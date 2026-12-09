# One bolt pair v1 — explicit native projections

`profile.json`: one ISO 4017 M10×40 white-zinc steel preset, native parameter/slot
mapping, five matching dimensions, density and selected PBR fields.
`provenance.json`: pinned proto-3 source hashes and CPU dependencies.
`observed-proto3.json`: actual original peer URL/inheritance/parameter/scope API
replay with local input hashes. MIT notice retained in `LICENSE.proto3`.

```sh
npm run standards:bolt-pair
npm run standards:bolt-pair -- --peer-dir out/labs-bolt/proto3
npx vitest run src/interop/__tests__/boltPair.test.ts
npm run test:browser
```

Local mode is offline; peer mode explicitly executes reviewed pinned foreign code
only after hash/dependency checks. No source patch, alias shim or copied parser.
Initial CPU replay did not build peer geometry/UI. The later explicit browser
command builds and opens both original production apps for one desktop preset,
not the full peer UI/visual suite or independent adoption. Native peer writer drops defaults; dedicated pair
inspector requires explicit grade/finish and rejects its abbreviated output.

[User flow, reproduction, evidence boundaries](../../../docs/labs/BOLT-PAIR.md).
Not a global alloy alias, full geometric/material equivalence, strength certificate,
normative certification, or a replacement for the normal query writer.

## Explicit two-app browser replay

`browser-source.json`: complete reviewed peer browser source inventory (200 files).
`observed-browser.json`: actual two-production-app observations, bound to local
source/harness inputs. Native peer Share drops grade/finish; our inspector refuses
atomically, explains the omission, and accepts only explicit recovery + consent.
Both masses/volumes are recorded, not asserted equal. They use different quality
policies. Never adjust density to force apparent mass parity.

```sh
npm ci --prefix out/labs-bolt/proto3 --ignore-scripts
npm run test:bolt-roundtrip -- --peer-dir out/labs-bolt/proto3
```

No automatic network/install. Foreign build only after explicit opt-in and pinned
source verification; no source/config patch. Builds/screenshots/logs/runtime report
stay ignored under out/labs-bolt/browser-replay/. npm test checks historical inputs,
not browser execution; node source-guard tests run offline in standards:check.
