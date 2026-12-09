[English](README.md) | [日本語](README.ja.md)

# MirageX

Server-side React framework that syncs a Unit tree to a Resonite-side mirror over WebSocket.

You write a Resonite UI (or any object tree) as React components running on a Node.js server. The object you place in Resonite connects to that server and mirrors the tree: when the React state changes, Resonite updates.

Status: `0.x`. APIs may change; a minor version (0.1 → 0.2) may break them. See [CHANGELOG.md](CHANGELOG.md).

## How it works

```text
[build time] @mirage-x/mirror
  Units' Resonite templates (ResFeedback.brson) + bundled core / frame
        │ output.brson (drag into Resonite)
        ▼
[Resonite] the mirror object
        │ WebSocket (sync)
        ▼
[run time] @mirage-x/server (your React app)

@mirage-x/core: the Unit definitions both sides share
```

- A **Unit** is one kind of Resonite object (a text, an image, a panel …) with typed props. In React it is a component; in Resonite it is a template slot.
- **`@mirage-x/core`** holds what both sides share: Unit definitions (`generateUnitConfig`, `UnitProp`, `UnitRef`) and the sync protocol.
- **`@mirage-x/mirror`** (build time) assembles every Unit's template, the MirageX core and a frame into one `output.brson`. You drag it into Resonite (or let users spawn it).
- **`@mirage-x/server`** (run time) renders your React app on the server and sends the changes to the mirror, which instantiates Unit templates and sets their props.
- A Unit's look is made **in Resonite**: you edit its template there, save it, and pull it back into your project as `ResFeedback.brson` (the **feedback** step).

## Packages

| Package | Role |
| --- | --- |
| [`@mirage-x/core`](packages/core) | Shared: Unit definitions (`generateUnitConfig`, `UnitProp`, `UnitRef`), `MirrorRef`, the sync protocol types |
| [`@mirage-x/server`](packages/server) | Run time: `MirageXServer`, `generateMain` (a Unit as a React component), hooks (`useMirrorRef`, `useBoundCallback`, `useMainRootContext`, `useLogger`), `Logger`, `LogContext` |
| [`@mirage-x/mirror`](packages/mirror) | Build time: `build()` → `output.brson`; feedback (`fetchFeedback`, `attachUnits`) |

An app uses all three: each Unit's `detail.ts` imports `@mirage-x/core`, its `main.tsx` and the app import `@mirage-x/server`, and its `mirror.ts` and the build script import `@mirage-x/mirror`. [`examples/basic`](examples/basic) is a complete app; the steps below follow it.

## Install

```bash
pnpm add @mirage-x/core @mirage-x/server @mirage-x/mirror react@19 express ws
pnpm add -D typescript tsx @types/react @types/express @types/ws @types/node
# or
npm install @mirage-x/core @mirage-x/server @mirage-x/mirror react@19 express ws
npm install -D typescript tsx @types/react @types/express @types/ws @types/node
```

The server setup below uses `express` and `ws` from your project; express 4 and 5 both work (use `@types/express` of the same major version). With pnpm, the `@types/*` packages are needed even for type checking alone: TypeScript does not see the ones `@mirage-x/server` depends on.

Requires Node.js 22 or later (22.13 or later for `@mirage-x/mirror`). The packages are ESM; a CommonJS project can `require()` them on Node.js 22.12 or later (Node's `require(esm)`; type-checking it needs TypeScript 5.8 or later with `module: nodenext`). `react` 19 (19.3 or later) is a peer dependency of `@mirage-x/server`: your components and the runtime must share one React. The three packages are released together; keep them at the same version.

With `declaration: true`, TypeScript writes the types of your Unit props as `import("@mirage-x/core/props")` in your `.d.ts` files. If you install with pnpm, TypeScript can name only the packages your project depends on itself. Add `@types/react` (a devDependency is enough) for the components you export, and, if you export what `@mirage-x/mirror` returns (frdt's `Document`), add `@frdt/frdt` to your `dependencies` (or `peerDependencies` for a library). A devDependency is not enough for `@frdt/frdt`.

## Quick start

The files below are ESM (top-level `await`, `import.meta.url`), so set `"type": "module"` in your `package.json`. They also need a `tsconfig.json` with `"jsx": "react-jsx"`; without it, tsx compiles JSX to `React.createElement` and rendering fails with `React is not defined`. A minimal one (see [examples/basic/tsconfig.json](examples/basic/tsconfig.json) for a stricter one):

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "jsx": "react-jsx",
    "types": ["node"],
    "strict": true,
    "skipLibCheck": true,
    "rootDir": "src",
    "outDir": "dist"
  },
  "include": ["src"]
}
```

### 1. Define a Unit

One directory per Unit, at `src/unit/<Package>/<Unit>/`. The Unit's `code` is `"<Package>/<Unit>"` and must match the directory (feedback is attached by it).

`detail.ts` — the Unit's props:

```ts
import { UnitProp, generateUnitConfig } from "@mirage-x/core";

const detail = {
  code: "PrimitiveUix/PrimitiveText",
  propsConfig: {
    content: UnitProp.String(""),
    size: UnitProp.Float(64),
    color: UnitProp.Color([0, 0, 0, 1]),
  },
};

export const unitConfig = generateUnitConfig(detail);
```

`main.tsx` — the React component (run time):

```ts
import { generateMain } from "@mirage-x/server";
import { unitConfig } from "./detail.js";

export const O = generateMain(unitConfig);
```

`mirror.ts` — the Resonite template (build time). It reads the Unit's feedback when there is one; a Unit without feedback starts empty:

```ts
import { generateMirrorUnitFromFeedback, readFeedbackIfExists } from "@mirage-x/mirror";
import { unitConfig } from "./detail.js";

export const mirror = generateMirrorUnitFromFeedback({
  config: unitConfig,
  rawFeedback: readFeedbackIfExists(new URL("./ResFeedback.brson", import.meta.url)),
});
```

Collect them: `src/unit/main.ts` exports the components, `src/unit/mirror.ts` the templates, keyed by package and unit name:

```ts
// src/unit/main.ts
export { O as PrimitiveText } from "./PrimitiveUix/PrimitiveText/main.js";

// src/unit/mirror.ts
import { mirror as PrimitiveText } from "./PrimitiveUix/PrimitiveText/mirror.js";
export const units = { PrimitiveUix: { PrimitiveText } };
```

### 2. Write the app

```tsx
// src/app.tsx
import { PrimitiveText } from "./unit/main.js";

export const App = () => <PrimitiveText content="Hello MirageX" size={64} />;
```

A Unit takes the props declared in its `propsConfig`; slot properties such as `name` or `position` are declared there too (`position: UnitProp.Float3([0, 0, 0])`). It accepts children when its detail has `children: "multi"`. Slot references between Units (`useMirrorRef` from `@mirage-x/server`, `UnitProp.Slot`, `UnitRef.Slot`) are described in [packages/core/docs/reference-prop.md](packages/core/docs/reference-prop.md).

### 3. Build `output.brson`

```ts
// src/build-mirror.ts
import { build, generateSimpleFrame } from "@mirage-x/mirror";
import { units } from "./unit/mirror.js";

await build(
  {
    appCode: "MyApp",
    outputPath: "output",
    cv: {
      mirage: {
        // Where the mirror connects. `fallback` is used when no cloud variable path is set.
        host: { path: "", ownerId: "", fallback: "localhost:3100" },
        useSsl: { path: "", fallback: false },
      },
    },
  },
  units,
  generateSimpleFrame, // or generateInstallFrame
);
```

To use your own frame (a frame feedback saved from Resonite, built like the bundled ones: a `Static.AppRoot` reference to the placeholder and a `DV` slot on the root, plus `Static.PanelRoot` for an install frame), pass `generateSimpleFrameFromFeedback(new URL("./frame/ResFeedback.brson", import.meta.url))` (or `generateInstallFrameFromFeedback`) instead. `attachSimpleFrame` / `attachInstallFrame` make that file from a fetched feedback when its `Static.FrameCode` is `Simple` / `InstalledAvatar` (with another code they warn and write nothing; without one they fail). For a frame with its own `Static.FrameCode`, `attachFrame({ inputPath, outputPath, expectedFrameCode })` does the same, and returns `false` when it skipped the feedback as a different frame. For full control, `placeCore(frame, { core, env }, (placeholder) => parent)` puts the core into a frame document under the slot you return; `parentOf(frame, placeholder)` finds the placeholder's parent.

Run it from the source with tsx, not from `tsc` output:

```bash
npx tsx src/build-mirror.ts
```

This writes `output/output.brson` and `output/version.json`. When the output has not changed, nothing is written. Rebuild after changing Units or their feedback.

Each Unit's `mirror.ts` reads the `ResFeedback.brson` next to it (`import.meta.url`), and `tsc` does not copy `.brson` files, so a build run from compiled output leaves the Units' templates empty without an error.

### 4. Start the server

```ts
// src/server.ts
import http from "node:http";
import { Logger, MirageXServer } from "@mirage-x/server";
import express from "express";
import { WebSocketServer } from "ws";
import { App } from "./app.js";

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });
app.use(express.json());

const mirageX = new MirageXServer(App, new Logger({ contextName: "my-app", logLevel: "info" }), {
  mirage: {
    url: "http://localhost:3100/",
    port: "3100",
    serverId: "my-app",
    apiPath: {
      info: "/info",
      output: "/output.brson",
      auth: "/auth/:connectionId",
      interactionEvent: "/events",
      websocket: "/ws",
    },
  },
  main: { appCode: "MyApp", outputPath: "output/output.brson", versionPath: "output/version.json" },
  auth: { url: "https://auth.example.local/" },
  platform: { api: { url: "https://api.resonite.com/" } },
});
mirageX.route(app, wss);

server.listen(3100);
```

Start it:

```bash
npx tsx src/server.ts
```

You can also compile it with `tsc` and run it with `node`. The server also serves the built object at `/output.brson`. See [examples/basic/src/server.ts](examples/basic/src/server.ts) for error handling and reloading `version.json` during development.

### 5. Open it in Resonite

Drag `output/output.brson` into a world. The object connects to the server and shows the app.

## Shaping Units in Resonite (feedback)

A new Unit's template is empty. You give it its look in Resonite and pull it back into the project:

1. In Resonite, edit the Unit's template under its `Main` slot (materials, layout, components …). For each value prop, point the `Props.<name>` dynamic field in the Unit's `DV/Props` at the field it should drive.
2. Save the object into a **public inventory folder** and copy the folder's `resrec:///...` link.
3. In your project, fetch the latest item in that folder and attach each Unit's template to `src/unit/<Package>/<Unit>/ResFeedback.brson`:

   ```ts
   // src/dev/resFeedback/feedbackUnit.ts
   import path from "node:path";
   import { fileURLToPath } from "node:url";
   import { attachUnits, fetchFeedback } from "@mirage-x/mirror";

   const feedbackDir = path.dirname(fileURLToPath(import.meta.url)); // staging (gitignore its files)
   const unitsRoot = path.resolve(feedbackDir, "../../unit");

   await fetchFeedback({ link: process.env.FEEDBACK_LINK!, outputPath: feedbackDir });
   attachUnits({ feedbackDir, unitsRoot, matchPattern: process.argv[2] ?? ".+" }); // e.g. "PrimitiveUix/.+"
   ```

   Put the folder's link in `.env` (gitignore it) and run the script:

   ```bash
   # .env: FEEDBACK_LINK=resrec:///...
   npx tsx --env-file=.env src/dev/resFeedback/feedbackUnit.ts
   ```

   An argument limits which Units are attached, e.g. `"PrimitiveUix/.+"`; by default all are.

   Gitignore the staging files `ResFeedbackOriginal.brson` and `ResFeedbackMetaOriginal.json`; commit each Unit's `ResFeedback.brson` (and `ResFeedbackMeta.json`).
4. Rebuild `output.brson`.

On attach, the developer's local connection settings (a local host such as `localhost` or a private IP in `Static.Web.Host` and similar variables, `http://` / `ws://` URLs) are cleared; other hosts, such as those of another app embedded in a frame, are kept. A Unit whose content did not change is not rewritten.

## Resonite versions

`output.brson` combines `.brson` files saved by Resonite at different times: the core and frame bundled in `@mirage-x/mirror`, and each Unit's feedback.

- The output's `VersionNumber` is the oldest of the core's, the frame's and the Units', and its `FeatureFlags` are the ones all of them have, so Resonite converts data saved by older versions when it loads the output. That conversion runs on the whole output, so save your Units' feedback with a Resonite version close to the bundled core's when you can.
- `build` warns when their versions are more than 90 days apart, when a feature flag is left out or differs, and when the core's or a Unit's `TypeVersions` entry differs from the output's. Each warning names a few parts and how many more there are; set `MIRAGE_X_FULL_WARNINGS=1` to list every part.
- A Unit without feedback takes the core's version and does not lower the output's.
- To write the frame's `VersionNumber` and `FeatureFlags` as they are instead, set `versionSource: "frame"` in the `build` config (the default is `"oldest"`). Data saved by older Resonite versions in the core or the Units is then not converted; `build` warns about the flags that differ from the frame's, and still warns when the versions are more than 90 days apart and when `TypeVersions` differ.

## Examples

| Example | Role |
| --- | --- |
| [`examples/basic`](examples/basic) | A UIX panel and a Slot reference demo (mirror build, server, unit feedback) |
| [`examples/check`](examples/check) | A checklist app that uses most features, for checking MirageX in Resonite by eye (before a release, for example) |

## Development

Requires Node.js `>=22.13` and [pnpm](https://pnpm.io). The pnpm version is pinned by `packageManager` in the root `package.json`; any recent pnpm (10+) switches to it automatically. Corepack is not required (it is no longer bundled with Node.js 25+).

```bash
pnpm install
pnpm build
pnpm typecheck   # builds packages, then type-checks packages and examples
pnpm test        # builds packages, then runs each package's tests
pnpm --filter @mirage-x/example-basic build:mirror
pnpm --filter @mirage-x/example-basic start
```

Example `package.json` files use npm semver ranges. Inside this monorepo, pnpm links them to the local packages.

CI (`.github/workflows/ci.yml`) runs install, build, typecheck, test and the example `build:mirror` on every pull request and on pushes to `master` and `develop`, then compares the example output with `examples/basic/baseline/output.brson` by structure and values (ids and the app version are not compared). When a change is meant to change the output (new feedback, a change in `mirror`), update the baseline in the same pull request:

```bash
pnpm --filter @mirage-x/example-basic build:mirror
pnpm --filter @mirage-x/example-basic baseline:update
```

```text
packages/
  core/      @mirage-x/core (shared)
  server/    @mirage-x/server (run time)
  mirror/    @mirage-x/mirror (assets/: bundled core and frames)
examples/
  basic/
  check/
```

### Updating the bundled core and frames

`packages/mirror/assets/` holds the MirageX core and the frames as Resonite `.brson`. To update them from Resonite:

1. Copy `packages/mirror/.env.example` to `.env` and set `FEEDBACK_LINK` to the folder's `resrec:///...` link.
2. Run:

   ```bash
   pnpm --filter @mirage-x/mirror feedback
   # = feedback:fetch, then
   #   feedback:attach:core           → assets/core/ResFeedback.brson
   #   feedback:attach:frame:simple   → assets/frame/simpleFrame/ResFeedback.brson
   #   feedback:attach:frame:install  → assets/frame/installFrame/ResFeedback.brson
   ```

The fetched item is staged as `packages/mirror/scripts/feedback/ResFeedbackOriginal.brson` (gitignored), byte for byte. A root named `Holder` is unwrapped. A frame is updated only when its `Static.FrameCode` matches (`Simple` / `InstalledAvatar`). The core and frames are read at build time, so `mirror` does not need rebuilding.

## Release

Work goes into `develop` through pull requests (open them against `develop`, not `master`). When `develop` has what the next version needs, it is merged into `master` and released from there.

All three packages are released together with the same version.

1. On `develop`, set `version` in `packages/core/package.json`, `packages/server/package.json`, `packages/mirror/package.json` and `packages/core/src/version.ts` (and the ranges in `examples/*/package.json` and `tests/*/package.json`), and add the entry to `CHANGELOG.md`. Check `develop` in Resonite with [`examples/check`](examples/check) (its `Check/*` units need templates first; see its README). Then open a pull request from `develop` to `master` and merge it with a merge commit (not squash or rebase, so `develop` stays in step with `master`).
2. If the packages do not have their trusted publishers on npmjs.com yet (see below), add them now. Then push a tag `v<version>` (e.g. `v0.1.1`) on the merge commit on `master`:

   ```bash
   git switch master
   git pull
   git tag v<version>
   git push origin v<version>
   ```

3. `.github/workflows/release.yml` checks that the tagged commit is on `master` and the tag matches the versions, builds, tests, packs (`workspace:^` becomes the real range) and publishes `@mirage-x/core`, `@mirage-x/server`, then `@mirage-x/mirror`, with npm provenance. It authenticates with npm trusted publishing (OIDC), so no token is stored: on npmjs.com, each package has GitHub Actions `rheniumNV` / `mirage-x` / `release.yml` as its trusted publisher. A version that is already on npm is skipped.

A trusted publisher can only be added to a package that already exists, and a new one expires unless it publishes within 2 days. So 0.1.0 was published by hand, and the trusted publishers are added right before the next release.

## License

[MIT](LICENSE)

## Development with generative AI

This project is developed with generative AI coding tools. Changes are reviewed and tested by the maintainer, including in Resonite.
