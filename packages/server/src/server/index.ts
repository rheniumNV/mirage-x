import cors from "cors";
import express from "express";
import json2emap from "json2emap";
import fs from "node:fs";
import http from "node:http";
import { isPromise } from "node:util/types";
import type { ReactElement } from "react";
import { WebSocketServer, type WebSocket } from "ws";
import type { Logger } from "../logger/index.js";
import { Connection } from "./connection.js";
import { DummyReactRenderer } from "./dummyReactRenderer.js";

export type MirageXServerConfig = {
  mirage: {
    url: string;
    port: string;
    serverId: string;
    apiPath: {
      info: string;
      output: string;
      auth: string;
      interactionEvent: string;
      websocket: string;
    };
    eventCountSolver?: (eventCount: number) => number;
  };
  main: {
    appCode: string;
    outputPath: string;
    versionPath: string;
  };
  auth: {
    url: string;
    defaultAuthenticationToken?: string;
  };
  platform: {
    api: { url: string };
  };
};

type RequestHandler = (
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) => Promise<void> | void;

const insuring =
  (handler: RequestHandler): RequestHandler =>
  async (req, res, next) => {
    try {
      await handler(req, res, next);
    } catch (err) {
      next(err);
    }
  };

/**
 * The parts of an express app that `route` uses. It is typed by shape, not as
 * `express.Express`, so an app of express 4 or 5 fits, with either major
 * version of `@types/express` (checked by tests/express5). Keep the method
 * syntax: with property syntax (`use: (...) => unknown`) neither fits.
 */
export type MirageXRouteApp = {
  use(path: string, ...handlers: express.RequestHandler[]): unknown;
  get(path: string, ...handlers: express.RequestHandler[]): unknown;
  post(path: string, ...handlers: express.RequestHandler[]): unknown;
};

export class MirageXServer {
  private config: MirageXServerConfig;
  private connectionMap = new Map<string, Connection>();
  private version: string;
  private app: () => ReactElement;
  private intervals: ReturnType<typeof setInterval>[] = [];

  constructor(
    app: () => ReactElement,
    private logger: Logger,
    config: MirageXServerConfig,
  ) {
    this.app = app;
    this.config = config;
    this.version = this.getVersion().version;

    if (this.config.auth.defaultAuthenticationToken) {
      console.info(
        "use defaultAuthenticationToken",
        this.config.auth.defaultAuthenticationToken,
      );
    }

    this.intervals.push(
      setInterval(() => {
        this.connectionMap.forEach((connection) => {
          connection.ws.ping();
        });
      }, 60000),
    );
  }

  private getVersion(): { version: string } {
    try {
      const version = JSON.parse(
        fs.readFileSync(this.config.main.versionPath, "utf8"),
      ) as { version: string };
      return version;
    } catch {
      return { version: "0" };
    }
  }

  info() {
    return {
      connections: this.connectionMap.size,
    };
  }

  reloadVersion() {
    const currentVersion = this.getVersion().version;
    if (currentVersion !== this.version) {
      console.info(`version changed: ${this.version} -> ${currentVersion}`);
      this.version = currentVersion;
      this.connectionMap.forEach((connection) => {
        connection.ws.send(
          JSON.stringify({ type: "version", data: { version: this.version } }),
        );
        connection.ws.close();
      });
      this.connectionMap.clear();
    }
  }

  private infoController(req: express.Request, res: express.Response) {
    const { format = "json" } = req.query;

    if (format !== "json" && format !== "emap") {
      res.status(400).send("bad request");
      return;
    }

    const info = {
      appCode: this.config.main.appCode,
      version: this.getVersion().version,
    };

    res.send(format === "json" ? JSON.stringify(info) : json2emap(info));
  }

  private websocketController = (ws: WebSocket, req: http.IncomingMessage) => {
    const ownerIp =
      typeof req.headers["x-forwarded-for"] === "string"
        ? req.headers["x-forwarded-for"]
        : req.socket.remoteAddress || "";

    console.info("connection", req.url, ownerIp);

    const connection = new Connection({
      ws,
      logger: this.logger,
      onClose: (closed) => {
        this.connectionMap.delete(closed.id);
      },
      ownerIp,
      version: this.version,
      serverId: this.config.mirage.serverId,
      authUrl: this.config.auth.url,
      app: this.app,
      platformApiUrl: this.config.platform.api.url,
      defaultAuthenticationToken: this.config.auth.defaultAuthenticationToken,
      eventCountSolver: this.config.mirage.eventCountSolver,
    });

    this.connectionMap.set(connection.id, connection);
  };

  private monitConnectionsController(
    _req: express.Request,
    res: express.Response,
  ) {
    const contents: {
      id: string;
      ownerId: string;
      isLoggedIn: boolean;
      eventCount: number;
    }[] = [];
    this.connectionMap.forEach((connection) => {
      contents.push({
        id: connection.id,
        ownerId: connection.logicManager?.ownerId ?? "",
        isLoggedIn: connection.logicManager?.authentication?.token != null,
        eventCount: connection.event_count,
      });
    });
    res.send(
      `<html><body>${contents
        .map(
          (c) =>
            `<div>${c.id} ${c.ownerId} ${c.isLoggedIn} ${c.eventCount}</div>`,
        )
        .join("")}</body></html>`,
    );
  }

  private authController(req: express.Request, res: express.Response) {
    const { connectionId } = req.params;
    const { serverId } = req.query;
    console.info("auth requested", req.method, connectionId, req.query);

    if (
      typeof connectionId !== "string" ||
      typeof req.headers.authorization !== "string"
    ) {
      console.warn("bad request");
      res.status(400).send("bad request");
      return;
    }
    if (serverId !== this.config.mirage.serverId) {
      console.warn("serverId mismatch");
      res.status(400).send("serverId mismatch");
      return;
    }

    const connection = this.connectionMap.get(connectionId);
    if (connection) {
      const token = req.headers.authorization.split(" ")[1];
      if (token) {
        void connection.logicManager?.auth({ token });
        console.info("auth success", connectionId);
        res.sendStatus(200);
        return;
      }
    }
    console.warn("connection not found");
    res.status(404).send("connection not found");
  }

  private interactionEventController(
    req: express.Request,
    res: express.Response,
  ) {
    const { userId, lang, connectionId, data } = req.body ?? {};
    const { serverId } = req.query;

    this.logger.debug(
      "interactionEventController",
      JSON.stringify(req.body),
      JSON.stringify(req.query),
    );

    if (serverId !== this.config.mirage.serverId) {
      console.warn("serverId mismatch");
      res.status(400).send("serverId mismatch");
      return;
    }
    if (
      typeof userId !== "string" ||
      typeof lang !== "string" ||
      typeof connectionId !== "string" ||
      typeof data !== "object" ||
      data === null
    ) {
      res.status(400).send("bad request");
      return;
    }

    const { id: funcId, data: args } = data as {
      id?: unknown;
      data?: unknown;
    };
    if (
      typeof funcId !== "string" ||
      typeof args !== "object" ||
      args === null
    ) {
      res.status(400).send("bad request");
      return;
    }

    const connection = this.connectionMap.get(connectionId);
    if (!connection) {
      console.log("connection not found");
      res.status(404).send("connection not found");
      return;
    }

    const func = connection.logicManager?.syncFunctionMap.get(funcId);
    if (!func) {
      console.log("function not found");
      res.status(404).send("function not found");
      return;
    }

    try {
      const invoke = () => {
        try {
          // Updates the handler makes synchronously are rendered before this
          // returns (those after an `await` are rendered in a microtask).
          const result = DummyReactRenderer.flushSync(() =>
            func({ userId, lang }, ...(args as unknown[])),
          );
          if (isPromise(result)) {
            result.catch((e: unknown) => {
              console.error("catch interactionEvent error", e);
            });
          }
        } catch (e) {
          console.error(e);
        }
      };

      if (process.env.NODE_ENV !== "production") {
        setTimeout(invoke, 100);
      } else {
        invoke();
      }
    } catch (e) {
      console.error(e);
    }
    res.send("ok");
  }

  route(app: MirageXRouteApp, wss: WebSocketServer) {
    app.use("/output.brson", express.static(this.config.main.outputPath));
    app.get(
      "/connections",
      insuring(this.monitConnectionsController.bind(this)),
    );
    app.get("/info", insuring(this.infoController.bind(this)));
    app.use(
      "/auth/:connectionId",
      cors({
        origin: this.config.auth.url.endsWith("/")
          ? this.config.auth.url.slice(0, -1)
          : this.config.auth.url,
        methods: ["GET"],
      }),
      insuring(this.authController.bind(this)),
    );
    app.post("/events", insuring(this.interactionEventController.bind(this)));
    wss.on("connection", this.websocketController);
  }
}
