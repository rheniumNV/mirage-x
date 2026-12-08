import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";

import express from "express";
import { WebSocket, WebSocketServer } from "ws";

import { Logger, MirageXServer } from "../src/index.js";

const SECRET = "secret-token-for-test";

describe("MirageXServer routes", () => {
  const logged: unknown[][] = [];
  let server: http.Server;
  let mirageX: MirageXServer;
  let base = "";
  const { info, log, warn, debug, error } = console;

  before(async () => {
    // Every log line, also those of the connections below.
    console.info = console.log = console.warn = console.debug = console.error =
      (...args: unknown[]) => {
        logged.push(args);
      };
    {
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
    }
  });

  after(() => {
    Object.assign(console, { info, log, warn, debug, error });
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

  it("does not log the default authentication token", async () => {
    // A connection: its init gives the token to the connection's app.
    const ws = new WebSocket(base.replace("http", "ws"));
    const initialData = new Promise<void>((resolve, reject) => {
      ws.on("message", (message) => {
        if (String(message).includes("initialData")) resolve();
      });
      ws.on("error", reject);
    });
    await new Promise((resolve) => ws.once("open", resolve));
    // The server's version is "0" without a version file.
    const init = { version: "0", ownerId: "U-test", lang: "ja" };
    ws.send(JSON.stringify({ type: "init", data: init }));
    await initialData;
    ws.close();
    await new Promise((resolve) => ws.once("close", resolve));

    const text = logged
      .map((args) =>
        args
          .map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg)))
          .join(" "),
      )
      .join("\n");
    assert.match(text, /use defaultAuthenticationToken/);
    // The connection's app was created (it logs this line).
    assert.match(text, /^init \S+ ja$/m);
    assert.ok(!text.includes(SECRET));
  });
});
