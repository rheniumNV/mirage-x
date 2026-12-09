[English](https://github.com/rheniumNV/mirage-x/blob/master/packages/server/README.md) | [日本語](https://github.com/rheniumNV/mirage-x/blob/master/packages/server/README.ja.md)

# @mirage-x/server

The run-time part of [MirageX](https://github.com/rheniumNV/mirage-x#readme), a server-side React framework that syncs a Unit tree to a Resonite-side mirror over WebSocket.

- `MirageXServer`: renders your React app on the server and sends its changes to the mirror in Resonite (express + WebSocket)
- `generateMain`: a Unit as a React component
- Hooks: `useMirrorRef`, `useBoundCallback`, `useMainRootContext`
- `Logger`, and `useLogger` / `LogContext` for logging from your components: `useLogger()` returns a logger under the one given to `MirageXServer`, with the contexts `connection > render` and the connection's `connectionId`, and `LogContext` gives its children a further child logger with its own context name. The `logLevel` of the logger given to `MirageXServer` also controls MirageX's own logs; `debug` logs every message received from Resonite

`react` 19 (19.3 or later) is a peer dependency: your components and the runtime must share one React.

MirageX is published as three packages, used together: [`@mirage-x/core`](https://www.npmjs.com/package/@mirage-x/core) (shared Unit definitions), [`@mirage-x/server`](https://www.npmjs.com/package/@mirage-x/server) (run time) and [`@mirage-x/mirror`](https://www.npmjs.com/package/@mirage-x/mirror) (build time). **See the [MirageX README](https://github.com/rheniumNV/mirage-x#readme) for how to use them**, and [`examples/basic`](https://github.com/rheniumNV/mirage-x/tree/master/examples/basic) for a complete app.

```bash
npm install @mirage-x/core @mirage-x/server @mirage-x/mirror react@19
```

Node.js 22 or later, ESM (also `require()`-able on Node.js 22.12 or later). Keep the three packages at the same version.

## License

MIT

## Development with generative AI

This project is developed with generative AI coding tools. Changes are reviewed and tested by the maintainer, including in Resonite.
