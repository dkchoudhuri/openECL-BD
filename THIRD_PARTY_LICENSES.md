# Third-party licences

openECL-BD is licensed under the [GNU AGPL-3.0](LICENSE). It depends on the open-source
packages below, each under its own licence. All are compatible with AGPL-3.0.

Generated from `package-lock.json` by `node scripts/gen-third-party-licenses.mjs` (run
`npm install` first, then regenerate when dependencies change). Licence identifiers are as
declared by each package; consult each package for its full licence text and copyright notices.

## Summary

- **Runtime** (dependencies of the web app, shipped to users in its bundle):
  58 packages — MIT (43), ISC (11), BSD-3-Clause (2), 0BSD (1), MIT AND ISC (1).
- **Development and build tools** (not distributed in the built app): 207 packages —
  MIT (150), Apache-2.0 (34), MPL-2.0 (12), ISC (8), BSD-2-Clause (1), BSD-3-Clause (1), CC-BY-4.0 (1).
- The `calc-run` Edge Function additionally imports `@supabase/supabase-js` (MIT) from esm.sh at
  deploy time.

Notes:

- `lightningcss` (MPL-2.0) is a CSS build tool used by Vite; it is not shipped in the built app.
  MPL-2.0 is a file-level copyleft licence compatible with AGPL-3.0.
- `caniuse-lite` (CC-BY-4.0) is browser-support data used at build time; attribution: Alexis
  Deveria and contributors, https://caniuse.com.
- `xlsx` (SheetJS Community Edition, Apache-2.0) is used only to read the seed workbook.

## Runtime packages

| Package | Version | Licence |
|---|---|---|
| @babel/runtime | 7.29.19 | MIT |
| @supabase/auth-js | 2.120.0 | MIT |
| @supabase/functions-js | 2.120.0 | MIT |
| @supabase/phoenix | 0.4.5 | MIT |
| @supabase/postgrest-js | 2.120.0 | MIT |
| @supabase/realtime-js | 2.120.0 | MIT |
| @supabase/storage-js | 2.120.0 | MIT |
| @supabase/supabase-js | 2.120.0 | MIT |
| @types/d3-array | 3.2.2 | MIT |
| @types/d3-color | 3.1.3 | MIT |
| @types/d3-ease | 3.0.2 | MIT |
| @types/d3-interpolate | 3.0.4 | MIT |
| @types/d3-path | 3.1.1 | MIT |
| @types/d3-scale | 4.0.9 | MIT |
| @types/d3-shape | 3.2.0 | MIT |
| @types/d3-time | 3.0.4 | MIT |
| @types/d3-timer | 3.0.2 | MIT |
| @types/react | 19.3.4 | MIT |
| clsx | 2.1.1 | MIT |
| cookie | 1.1.1 | MIT |
| csstype | 3.2.4 | MIT |
| d3-array | 3.2.5 | ISC |
| d3-color | 3.1.1 | ISC |
| d3-ease | 3.0.2 | BSD-3-Clause |
| d3-format | 3.1.3 | ISC |
| d3-interpolate | 3.0.2 | ISC |
| d3-path | 3.1.1 | ISC |
| d3-scale | 4.0.3 | ISC |
| d3-shape | 3.2.1 | ISC |
| d3-time | 3.1.1 | ISC |
| d3-time-format | 4.1.1 | ISC |
| d3-timer | 3.0.2 | ISC |
| decimal.js-light | 2.5.1 | MIT |
| dom-helpers | 5.2.1 | MIT |
| eventemitter3 | 4.0.7 | MIT |
| fast-equals | 5.4.8 | MIT |
| iceberg-js | 0.8.1 | MIT |
| internmap | 2.0.3 | ISC |
| js-tokens | 4.0.0 | MIT |
| lodash | 4.18.1 | MIT |
| loose-envify | 1.4.0 | MIT |
| object-assign | 4.1.1 | MIT |
| prop-types | 15.8.1 | MIT |
| react | 19.3.1 | MIT |
| react-dom | 19.3.1 | MIT |
| react-is | 16.13.1 | MIT |
| react-is | 18.3.1 | MIT |
| react-router | 7.18.7 | MIT |
| react-router-dom | 7.18.7 | MIT |
| react-smooth | 4.0.4 | MIT |
| react-transition-group | 4.4.5 | BSD-3-Clause |
| recharts | 2.15.4 | MIT |
| recharts-scale | 0.4.5 | MIT |
| scheduler | 0.28.0 | MIT |
| set-cookie-parser | 2.7.3 | MIT |
| tiny-invariant | 1.3.3 | MIT |
| tslib | 2.8.1 | 0BSD |
| victory-vendor | 36.9.2 | MIT AND ISC |

## Development and build tools

| Package | Version | Licence |
|---|---|---|
| @alloc/quick-lru | 5.3.0 | MIT |
| @ecies/ciphers | 0.2.7 | MIT |
| @esbuild/aix-ppc64 | 0.28.2 | MIT |
| @esbuild/android-arm | 0.28.2 | MIT |
| @esbuild/android-arm64 | 0.28.2 | MIT |
| @esbuild/android-x64 | 0.28.2 | MIT |
| @esbuild/darwin-arm64 | 0.28.2 | MIT |
| @esbuild/darwin-x64 | 0.28.2 | MIT |
| @esbuild/freebsd-arm64 | 0.28.2 | MIT |
| @esbuild/freebsd-x64 | 0.28.2 | MIT |
| @esbuild/linux-arm | 0.28.2 | MIT |
| @esbuild/linux-arm64 | 0.28.2 | MIT |
| @esbuild/linux-ia32 | 0.28.2 | MIT |
| @esbuild/linux-loong64 | 0.28.2 | MIT |
| @esbuild/linux-mips64el | 0.28.2 | MIT |
| @esbuild/linux-ppc64 | 0.28.2 | MIT |
| @esbuild/linux-riscv64 | 0.28.2 | MIT |
| @esbuild/linux-s390x | 0.28.2 | MIT |
| @esbuild/linux-x64 | 0.28.2 | MIT |
| @esbuild/netbsd-arm64 | 0.28.2 | MIT |
| @esbuild/netbsd-x64 | 0.28.2 | MIT |
| @esbuild/openbsd-arm64 | 0.28.2 | MIT |
| @esbuild/openbsd-x64 | 0.28.2 | MIT |
| @esbuild/openharmony-arm64 | 0.28.2 | MIT |
| @esbuild/sunos-x64 | 0.28.2 | MIT |
| @esbuild/win32-arm64 | 0.28.2 | MIT |
| @esbuild/win32-ia32 | 0.28.2 | MIT |
| @esbuild/win32-x64 | 0.28.2 | MIT |
| @jridgewell/gen-mapping | 0.3.13 | MIT |
| @jridgewell/resolve-uri | 3.1.3 | MIT |
| @jridgewell/sourcemap-codec | 1.6.0 | MIT |
| @jridgewell/trace-mapping | 0.3.31 | MIT |
| @noble/ciphers | 1.3.0 | MIT |
| @noble/curves | 1.9.7 | MIT |
| @noble/hashes | 1.8.0 | MIT |
| @noble/hashes | 1.8.2 | MIT |
| @nodelib/fs.scandir | 2.1.5 | MIT |
| @nodelib/fs.stat | 2.0.5 | MIT |
| @nodelib/fs.walk | 1.2.8 | MIT |
| @oxc-project/types | 0.161.0 | MIT |
| @rolldown/binding-android-arm-eabi | 1.4.0 | MIT |
| @rolldown/binding-android-arm64 | 1.4.0 | MIT |
| @rolldown/binding-darwin-arm64 | 1.4.0 | MIT |
| @rolldown/binding-darwin-x64 | 1.4.0 | MIT |
| @rolldown/binding-freebsd-x64 | 1.4.0 | MIT |
| @rolldown/binding-linux-arm-gnueabihf | 1.4.0 | MIT |
| @rolldown/binding-linux-arm64-gnu | 1.4.0 | MIT |
| @rolldown/binding-linux-arm64-musl | 1.4.0 | MIT |
| @rolldown/binding-linux-ppc64-gnu | 1.4.0 | MIT |
| @rolldown/binding-linux-s390x-gnu | 1.4.0 | MIT |
| @rolldown/binding-linux-x64-gnu | 1.4.0 | MIT |
| @rolldown/binding-linux-x64-musl | 1.4.0 | MIT |
| @rolldown/binding-openharmony-arm64 | 1.4.0 | MIT |
| @rolldown/binding-wasm32-wasi | 1.4.0 | MIT |
| @rolldown/binding-win32-arm64-msvc | 1.4.0 | MIT |
| @rolldown/binding-win32-x64-msvc | 1.4.0 | MIT |
| @rolldown/pluginutils | 1.1.2 | MIT |
| @supabase/cli-darwin-arm64 | 2.122.1 | MIT |
| @supabase/cli-darwin-x64 | 2.122.1 | MIT |
| @supabase/cli-linux-arm64 | 2.122.1 | MIT |
| @supabase/cli-linux-arm64-musl | 2.122.1 | MIT |
| @supabase/cli-linux-x64 | 2.122.1 | MIT |
| @supabase/cli-linux-x64-musl | 2.122.1 | MIT |
| @supabase/cli-windows-arm64 | 2.122.1 | MIT |
| @supabase/cli-windows-x64 | 2.122.1 | MIT |
| @types/node | 26.6.12 | MIT |
| @types/pg | 8.23.1 | MIT |
| @types/react-dom | 19.3.0 | MIT |
| @typescript/typescript-aix-ppc64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-darwin-arm64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-darwin-x64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-freebsd-arm64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-freebsd-x64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-linux-arm | 7.0.2 | Apache-2.0 |
| @typescript/typescript-linux-arm64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-linux-loong64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-linux-mips64el | 7.0.2 | Apache-2.0 |
| @typescript/typescript-linux-ppc64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-linux-riscv64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-linux-s390x | 7.0.2 | Apache-2.0 |
| @typescript/typescript-linux-x64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-netbsd-arm64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-netbsd-x64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-openbsd-arm64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-openbsd-x64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-sunos-x64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-win32-arm64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-win32-x64 | 7.0.2 | Apache-2.0 |
| @vitejs/plugin-react | 6.3.1 | MIT |
| adler-32 | 1.3.1 | Apache-2.0 |
| any-promise | 1.3.0 | MIT |
| anymatch | 3.1.3 | ISC |
| arg | 5.0.2 | MIT |
| autoprefixer | 10.7.1 | MIT |
| baseline-browser-mapping | 2.11.44 | Apache-2.0 |
| binary-extensions | 2.3.0 | MIT |
| braces | 3.0.3 | MIT |
| browserslist | 4.29.6 | MIT |
| camelcase-css | 2.0.1 | MIT |
| caniuse-lite | 1.0.30001833 | CC-BY-4.0 |
| cfb | 1.2.2 | Apache-2.0 |
| chokidar | 3.6.0 | MIT |
| codepage | 1.15.0 | Apache-2.0 |
| commander | 4.1.1 | MIT |
| crc-32 | 1.2.2 | Apache-2.0 |
| detect-libc | 2.1.2 | Apache-2.0 |
| didyoumean | 1.2.2 | Apache-2.0 |
| dlv | 1.1.3 | MIT |
| dotenv | 16.6.1 | BSD-2-Clause |
| eciesjs | 0.5.2 | MIT |
| electron-to-chromium | 1.5.507 | ISC |
| es-errors | 1.3.0 | MIT |
| esbuild | 0.28.2 | MIT |
| escalade | 3.2.0 | MIT |
| fast-glob | 3.3.3 | MIT |
| fastq | 1.20.5 | ISC |
| fdir | 6.5.0 | MIT |
| fill-range | 7.1.1 | MIT |
| frac | 1.1.2 | Apache-2.0 |
| fraction.js | 5.3.4 | MIT |
| fsevents | 2.3.3 | MIT |
| function-bind | 1.1.2 | MIT |
| glob-parent | 5.1.2 | ISC |
| glob-parent | 6.0.2 | ISC |
| hasown | 2.0.4 | MIT |
| is-binary-path | 2.1.0 | MIT |
| is-core-module | 2.18.0 | MIT |
| is-extglob | 2.1.1 | MIT |
| is-glob | 4.0.3 | MIT |
| is-number | 7.0.0 | MIT |
| jiti | 1.21.7 | MIT |
| jose | 6.3.1 | MIT |
| lightningcss | 1.33.0 | MPL-2.0 |
| lightningcss-android-arm64 | 1.33.0 | MPL-2.0 |
| lightningcss-darwin-arm64 | 1.33.0 | MPL-2.0 |
| lightningcss-darwin-x64 | 1.33.0 | MPL-2.0 |
| lightningcss-freebsd-x64 | 1.33.0 | MPL-2.0 |
| lightningcss-linux-arm-gnueabihf | 1.33.0 | MPL-2.0 |
| lightningcss-linux-arm64-gnu | 1.33.0 | MPL-2.0 |
| lightningcss-linux-arm64-musl | 1.33.0 | MPL-2.0 |
| lightningcss-linux-x64-gnu | 1.33.0 | MPL-2.0 |
| lightningcss-linux-x64-musl | 1.33.0 | MPL-2.0 |
| lightningcss-win32-arm64-msvc | 1.33.0 | MPL-2.0 |
| lightningcss-win32-x64-msvc | 1.33.0 | MPL-2.0 |
| lilconfig | 3.1.5 | MIT |
| lines-and-columns | 1.2.4 | MIT |
| merge2 | 1.4.1 | MIT |
| micromatch | 4.0.8 | MIT |
| mz | 2.7.0 | MIT |
| nanoid | 3.3.20 | MIT |
| napi-windows-process-start-time | 0.1.0 | MIT |
| node-releases | 2.0.69 | MIT |
| normalize-path | 3.0.0 | MIT |
| object-hash | 3.0.0 | MIT |
| path-parse | 1.0.7 | MIT |
| pg | 8.23.1 | MIT |
| pg-cloudflare | 1.4.1 | MIT |
| pg-connection-string | 2.14.1 | MIT |
| pg-int8 | 1.0.1 | ISC |
| pg-pool | 3.14.0 | MIT |
| pg-protocol | 1.16.1 | MIT |
| pg-types | 2.2.0 | MIT |
| pgpass | 1.0.5 | MIT |
| picocolors | 1.1.1 | ISC |
| picomatch | 2.3.2 | MIT |
| picomatch | 4.0.7 | MIT |
| pirates | 4.0.7 | MIT |
| postcss | 8.5.35 | MIT |
| postcss-import | 15.1.0 | MIT |
| postcss-js | 4.1.0 | MIT |
| postcss-load-config | 6.0.1 | MIT |
| postcss-nested | 6.2.0 | MIT |
| postcss-selector-parser | 6.1.6 | MIT |
| postcss-value-parser | 4.2.0 | MIT |
| postgres-array | 2.0.0 | MIT |
| postgres-bytea | 1.0.1 | MIT |
| postgres-date | 1.0.7 | MIT |
| postgres-interval | 1.2.0 | MIT |
| queue-microtask | 1.2.3 | MIT |
| read-cache | 1.0.2 | MIT |
| readdirp | 3.6.0 | MIT |
| resolve | 1.22.14 | MIT |
| reusify | 1.1.0 | MIT |
| rolldown | 1.4.0 | MIT |
| run-parallel | 1.2.0 | MIT |
| source-map-js | 1.3.0 | BSD-3-Clause |
| split2 | 4.2.0 | ISC |
| ssf | 0.11.2 | Apache-2.0 |
| sucrase | 3.35.1 | MIT |
| supabase | 2.122.1 | MIT |
| supports-preserve-symlinks-flag | 1.0.0 | MIT |
| tailwindcss | 3.4.19 | MIT |
| thenify | 3.3.1 | MIT |
| thenify-all | 1.6.0 | MIT |
| tinyglobby | 0.2.17 | MIT |
| to-regex-range | 5.0.1 | MIT |
| ts-interface-checker | 0.1.13 | Apache-2.0 |
| tsx | 4.23.16 | MIT |
| typescript | 7.0.2 | Apache-2.0 |
| undici-types | 8.9.0 | MIT |
| update-browserslist-db | 1.4.0 | MIT |
| util-deprecate | 1.0.2 | MIT |
| vite | 8.4.3 | MIT |
| wmf | 1.0.2 | Apache-2.0 |
| word | 0.3.0 | Apache-2.0 |
| xlsx | 0.18.5 | Apache-2.0 |
| xtend | 4.0.2 | MIT |
