import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";

import express from "express";
import { WebSocket, WebSocketServer } from "ws";

import { Logger, MirageXServer, type LogLevel } from "../src/index.js";

const SECRET = "secret-token-for-test";

type Started = { base: string; logged: unknown[][]; stop: () => void };

/**
 * A MirageXServer on a free port, with every console call recorded (also
 * those of its connections) instead of printed.
 */
const start = async (logLevel: LogLevel): Promise<Started> => {
  const logged: unknown[][] = [];
  const { info, log, warn, debug, error } = console;
  console.info = console.log = console.warn = console.debug = console.error =
    (...args: unknown[]) => {
      logged.push(args);
    };
  const restore = () => Object.assign(console, { info, log, warn, debug, error });
  try {
    return await listen(logLevel, logged, restore);
  } catch (e) {
    restore();
    throw e;
  }
};

const listen = async (
  logLevel: LogLevel,
  logged: unknown[][],
  restore: () => void,
): Promise<Started> => {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server });
  app.use(express.json());
  const mirageX = new MirageXServer(
    () => <></>,
    new Logger({ contextName: "test", logLevel }),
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
  return {
    base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    logged,
    stop: () => {
      restore();
      // MirageXServer has no close() yet (#61); stop its ping interval here.
      const { intervals } = mirageX as unknown as {
        intervals: ReturnType<typeof setInterval>[];
      };
      intervals.forEach(clearInterval);
      server.closeAllConnections();
      server.close();
    },
  };
};

/** Opens a connection, sends its init and closes it again. */
const connectOnce = async (base: string) => {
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
  // Let the server handle the close too.
  await new Promise((resolve) => setTimeout(resolve, 50));
};

const textOf = (logged: unknown[][]) =>
  logged
    .map((args) =>
      args
        .map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg)))
        .join(" "),
    )
    .join("\n");

describe("MirageXServer routes", () => {
  let started: Started;
  before(async () => {
    started = await start("debug");
  });
  after(() => started.stop());

  it("does not serve the connection list (a debug page)", async () => {
    const res = await fetch(`${started.base}/connections`);
    assert.equal(res.status, 404);
  });

  it("still serves /info", async () => {
    const res = await fetch(`${started.base}/info`);
    assert.equal(res.status, 200);
  });

  it("does not log the default authentication token", async () => {
    // A connection: its init gives the token to the connection's app.
    await connectOnce(started.base);
    const text = textOf(started.logged);
    assert.match(text, /use defaultAuthenticationToken/);
    // The connection's app was created (it logs this line).
    assert.match(text, /\binit ja connectionId: \S+/);
    assert.ok(!text.includes(SECRET));
  });
});

describe("MirageXServer logs", () => {
  it("logs through the Logger, so its logLevel silences them", async () => {
    const started = await start("warn");
    try {
      await connectOnce(started.base);
      await fetch(`${started.base}/info`);
      // Logged at info: the request, and that the token was received.
      const res = await fetch(`${started.base}/auth/unknown?serverId=server`, {
        headers: { authorization: "Bearer token" },
      });
      assert.equal(res.status, 404);
    } finally {
      started.stop();
    }
    // At "warn", the connection, its init, the messages received, the close
    // and the auth request are not logged (the unknown connection is a warning,
    // so it is the one line).
    assert.deepEqual(
      textOf(started.logged).split("\n").map((line) => line.replace(/^\[WARN\] \S+ /, "")),
      ["[test] connection not found "],
    );
  });

  it("logs a connection's lines with the Logger's context", async () => {
    const started = await start("debug");
    try {
      await connectOnce(started.base);
    } finally {
      started.stop();
    }
    const text = textOf(started.logged);
    assert.match(text, /\[DEBUG\] \S+ \[test > connection\] received/);
    assert.match(text, /\[INFO\] \S+ \[test > connection\] close/);
  });
});
