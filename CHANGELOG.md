# Changelog

`@mirage-x/core`, `@mirage-x/server` and `@mirage-x/mirror` are released together with the same version.

## 0.1.3

- All packages:
  - `exports` has a `default` condition, so a CommonJS project can `require()` the packages on Node.js 22.12 or later (22.13 or later for `@mirage-x/mirror`; Node's `require(esm)`; type-checking it needs TypeScript 5.8 or later with `module: nodenext`).
  - Optional fields of the public API that you pass values to accept `undefined` under `exactOptionalPropertyTypes` (Unit props and refs, `Logger` options, `auth.defaultAuthenticationToken`, `mirage.eventCountSolver`, `generateMirrorUnitFromFeedback`'s `rawFeedback`, `BuildConfig`). Passing `undefined` uses the default, as before.
- `@mirage-x/core`:
  - Fixed: with `declaration: true`, exporting a Unit component failed with TS2742 because its props' types were not reachable through `exports`. They are published as `@mirage-x/core/props`. With pnpm, your project also needs some direct dependencies for TypeScript to name these types; see the README.
  - A Unit component's props type is `getMainProps<Detail>`: each prop may be left out or `undefined`. It reads the same as before without `exactOptionalPropertyTypes`, and declaration files write it as `getMainProps<...>`.
- `@mirage-x/server`:
  - Removed the `/connections` route, a debugging leftover that listed every connection's owner (Resonite user id) and login state without authentication. It now returns 404. The unused `MirageXServer.info()` method, which returned the number of connections, is removed too.
  - Logs no longer contain the default authentication token: at startup and in the `init` log (now only the connection id and language). The `/auth` log no longer includes the request's query string. An authentication error is logged by its name and message only, not with the token's payload.
  - The server's own logs (connections, messages received, `init`, authentication, events, render errors) go through the `Logger` given to `MirageXServer`, so its `logLevel` controls them; they were written with `console` before, whatever the level. A connection's lines carry the context `connection` and its `connectionId`; so does the logger from `useLogger()`, now `connection > render` (it was `render` under the logger given to `MirageXServer`). `debug` logs every message received from Resonite. "connection not found" and "function not found" are warnings now. `Logger`'s methods take any values, not only strings.
  - The `/auth` log says "auth token received" instead of "auth success": the token is verified afterwards, which logs "auth success" or "auth failed".
  - `route(app, wss)` takes `MirageXRouteApp`, the parts of an express app it uses, so an app or router of express 4 or 5 fits with either major version of `@types/express`. `MirageXRouteApp` is exported.
  - The app passed to `MirageXServer` can be any `ComponentType` (for example a function component with optional props), not only `() => ReactElement`.
- `@mirage-x/mirror`:
  - Update `@frdt/frdt` to 0.5.1. With 0.5.0, pnpm warned about an unmet peer of `@napi-rs/wasm-runtime`, `npm install --strict-peer-deps` failed and a second copy of `@emnapi/*` was installed. Its Rust code is the same as 0.5.0, so the output does not change. If your project depends on `@frdt/frdt` itself, update it to 0.5.1 too (e.g. `pnpm update @frdt/frdt`), so that only one copy is installed.
- README: the install commands list `express`, `ws` and the `@types/*` packages; the Quick start says to set `"type": "module"`, gives a minimal `tsconfig.json` and shows how to run the build, the server and the feedback script (run the build from the source with tsx: a build run from `tsc` output leaves the Units' templates empty).

## 0.1.2

- `@mirage-x/server`:
  - Fixed: a second `init` message on a connection mounted another app and left the first one (and its send interval) running; only the first `init` is handled now, and one after the connection is closed is ignored.
  - Fixed: a connection whose `init` timed out was cleaned up twice and called `onClose` twice.
- `@mirage-x/mirror`:
  - Update `@frdt/frdt` to 0.5. A slot whose name Resonite saved as null no longer makes `build()` or attaching fail with "slot has no Name" where MirageX looks slots up by name; its name reads as an empty string.
  - The first `build()` after upgrading rewrites `output.brson` and gives it a new version (`Env.Version.Current`) even if no Unit changed: since frdt 0.4, `renumberIds` writes different bytes for the same structure. Later builds behave as before.
  - If you pass your own frdt `Document`s to MirageX (`generate*FrameFromFeedback`, `placeCore`), use `@frdt/frdt` 0.5 too; see its changelog for the changes since 0.2.
  - `engines` is now `node >=22.13`, which `@frdt/frdt` has required since 0.2 (it said `>=22` before). `@mirage-x/core` and `@mirage-x/server` still need Node.js 22 or later.
  - `attachFrame({ inputPath, outputPath, expectedFrameCode })` (type `AttachFrameOptions`) makes a frame's `ResFeedback.brson` from a fetched feedback, like `attachSimpleFrame` / `attachInstallFrame`, for a frame with its own `Static.FrameCode`. It returns `false` when the feedback is a different frame.
  - `build()` version warnings (Resonite versions more than 90 days apart, FeatureFlags, TypeVersions) name three parts and how many more there are when there are more than four; the version warning gives the oldest-to-newest range, and "FeatureFlag differs" names only the parts with another value. Set `MIRAGE_X_FULL_WARNINGS=1` (or `true`) to list every part.
  - `build()` checks on every build that the output has MirageX's ENV at the frame's `DV/ENV` and the core's `Main/DV/ENV`, and fails at once for a frame with another layout.
  - Fixed: rebuilding a changed output also rewrote `Env.Version.Current` in the ENV of another app embedded in the frame or in a Unit, and `compareOutput` ignored its version. Only MirageX's own ENV slots are updated and ignored now; when a `DV` holds more than one ENV, MirageX's is the last (attach warns about this).
  - Fixed: attaching a feedback cleared `Static.Web.Host` and `Env.Host.Fallback` whatever they held, removing the production host of another app embedded in a frame. They are now cleared only when they hold a local host (`localhost`, a name without a dot, `.local` and similar, a loopback, private, shared or link-local IP) or an `http://` / `ws://` URL. A cloud variable's fallback that looks like a host and a `WebsocketClient` URL, which were cleared only for an `http://` / `ws://` URL, are now also cleared when they hold a local host.

## 0.1.1

- `@mirage-x/server`:
  - Export `useLogger` and `LogContext`, so components can log through the logger given to `MirageXServer` (`useLogger()` returns its child with the context name `render` and throws outside MirageX's render; `<LogContext contextName="...">` gives a subtree its own child logger).
  - Rendering is synchronous on React 19 (0.1.0 left it to React's scheduler). When a connection's app has been rendered, and when a handler for an event from Resonite returns, the Units have been rendered and their effects have run; updates made in effects are rendered in the same pass. Other updates, such as those after an `await` or in a timer, are rendered in a microtask. Transitions (`startTransition`, `useDeferredValue`) are still deferred.
  - An effect that keeps setting state now stops with React's "Maximum update depth exceeded" error after about 50 renders, and the app unmounts, instead of re-rendering forever.
  - Fixed: a connection closed right after it opened left its app mounted, and an authentication change (`auth` / `clearAuth`) made before the app's first effects was lost.
  - Fixed: a Suspense boundary whose data was ready within 300 ms of showing its fallback did not show its content.
  - Fixed: a sync event waiting for its parent Unit was retried every millisecond forever once the connection closed or the Unit was removed, and a `destroyUnit` was sent for a removed Unit the mirror never had.
  - Fixed: a connection closed within 5 seconds of opening logged "initialize timeout" and was cleaned up twice.
- `@mirage-x/mirror`:
  - `generateSimpleFrameFromFeedback(feedback)` / `generateInstallFrameFromFeedback(feedback)` build a frame from your own frame feedback (a `.brson` path or URL, or a `Document`). `placeCore` and `parentOf` are exported for frames that need more control.
  - `versionSource` option of `build()` / `generateClient()` (type `VersionSource`): `"oldest"` (default, unchanged) or `"frame"`, which keeps the frame's `VersionNumber` and `FeatureFlags` as they are and warns about flags the frame and the other parts do not share.

## 0.1.0

First release.

- `@mirage-x/core`: what the run time and the build time share.
  - Unit definitions: `generateUnitConfig`, `UnitProp`, `UnitRef`
  - Slot references between Units: `MirrorRef` (`createMirrorRef`, `isMirrorRef`)
  - The types of the sync protocol between the server and the mirror in Resonite
  - No runtime dependencies.
- `@mirage-x/server`: the run time.
  - `MirageXServer`: renders a React app on the server and syncs its Units to the mirror in Resonite over WebSocket (express + ws)
  - `generateMain`: a Unit as a React component
  - Hooks: `useMirrorRef`, `useBoundCallback`, `useMainRootContext`
  - `Logger`
  - `react` 19 (19.3 or later) is a peer dependency.
- `@mirage-x/mirror`: the build time.
  - `build()`: assembles the Units' templates, the bundled core and a frame (`generateSimpleFrame` / `generateInstallFrame`) into `output.brson`, using [`@frdt/frdt`](https://www.npmjs.com/package/@frdt/frdt). Ids are renumbered from a fixed seed, and an unchanged output is not rewritten.
  - `generateMirrorUnitFromFeedback`: a Unit's template, from its feedback (`ResFeedback.brson`, as saved by Resonite) when there is one.
  - Feedback: `fetchFeedback` and `attachUnits` pull the Units shaped in Resonite into a project.
  - The output's `VersionNumber` is the oldest of the core's, the frame's and the Units', with the `FeatureFlags` all of them have; `build` warns when they are far apart.
  - `compareOutput`: compares two outputs by structure and values.

Known limitations: `UnitProp.Slot`'s `dvMode` is not applied yet; a Slot prop is always a `DynamicReferenceVariable<Slot>` ([#1](https://github.com/rheniumNV/mirage-x/issues/1)).
