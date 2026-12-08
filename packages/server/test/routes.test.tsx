import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";

import express from "express";
import { WebSocketServer } from "ws";

import { Logger, MirageXServer } from "../src/index.js";

const SECRET = "secret-token-for-test";

describe("MirageXServer routes", () => {
  const logged: unknown[][] = [];
  let server: http.Server;
  let mirageX: MirageXServer;
  let base = "";

  before(async () => {
    const { info, log, warn, debug } = console;
    console.info = console.log = console.warn = console.debug = (
      ...args: unknown[]
    ) => {
      logged.push(args);
    };
    try {
      const app = express();
      server = http.createServer(app);
      const wss = new WebSocketServer({ server });
      app.use(express.json());
      mirageX = new MirageXServer(
        () => <></>,
        new Logger({ contextName: "test", logLevel: "error" }),
        {
          mirage: {
            url: "http://127.0.0.1",
            port: "0",
            serverId: "server",
            apiPath: {
              info: "/info",
              output: "/output.brson",
              auth: "/auth/:connectionId",
              interactionEvent: "/events",
              websocket: "/ws",
            },
          },
          main: {
            appCode: "Test",
            outputPath: "/nonexistent/output.brson",
            versionPath: "/nonexistent/version.json",
          },
          auth: {
            url: "http://127.0.0.1:9/",
            defaultAuthenticationToken: SECRET,
          },
          platform: { api: { url: "http://127.0.0.1:9/" } },
        },
      );
      mirageX.route(app, wss);
      await new Promise<void>((resolve) => server.listen(0, resolve));
      base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    } finally {
      Object.assign(console, { info, log, warn, debug });
    }
  });

  after(() => {
    // MirageXServer has no close() yet (#61); stop its ping interval here.
    const { intervals } = mirageX as unknown as {
      intervals: ReturnType<typeof setInterval>[];
    };
    intervals.forEach(clearInterval);
    server.closeAllConnections();
    server.close();
  });

  it("does not serve the connection list (a debug page)", async () => {
    const res = await fetch(`${base}/connections`);
    assert.equal(res.status, 404);
  });

  it("still serves /info", async () => {
    const res = await fetch(`${base}/info`);
    assert.equal(res.status, 200);
  });

  it("does not log the default authentication token", () => {
    assert.ok(logged.length > 0);
    const text = logged.map((args) => args.map(String).join(" ")).join("\n");
    assert.ok(!text.includes(SECRET));
  });
});
