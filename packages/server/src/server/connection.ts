import json2emap from "json2emap";
import { randomUUID } from "node:crypto";
import type { WebSocket } from "ws";
import type { ComponentType } from "react";
import type { Logger } from "../logger/index.js";
import type { UnitChangeClientEvent } from "@mirage-x/core";
import { LogicManager } from "./logicManager.js";

type N2mEvent = {
  type: "init";
  data: {
    /**
     * Only "sync" is supported. Older clients send it explicitly; it may be
     * omitted. Any other value (e.g. the removed "tree" mode) is rejected.
     */
    eventType?: string;
    version: string;
    ownerId: string;
    lang: string;
  };
};

export class Connection {
  id: string;
  logger: Logger;
  ws: WebSocket;
  ownerIp: string;
  logicManager: LogicManager | undefined;
  version: string;
  serverId: string;
  authUrl: string;

  events: UnitChangeClientEvent[] = [];
  /** An init message has been received (only the first is handled). */
  private initialized = false;
  /** Cleaned up after the socket closed or the init timed out. */
  private closed = false;
  eventSendInterval: ReturnType<typeof setInterval> | undefined;

  constructor(init: {
    ws: WebSocket;
    logger: Logger;
    onClose: (connection: Connection) => void;
    ownerIp: string;
    version: string;
    serverId: string;
    authUrl: string;
    app: ComponentType;
    platformApiUrl: string;
    defaultAuthenticationToken?: string | undefined;
    eventCountSolver?: ((eventCount: number) => number) | undefined;
  }) {
    this.id = randomUUID();
    this.logger = init.logger.generateChildLogger({
      contextName: "connection",
      extraInfo: { connectionId: this.id },
    });
    this.ws = init.ws;
    this.ownerIp = init.ownerIp;
    this.version = init.version;
    this.serverId = init.serverId;
    this.authUrl = init.authUrl;

    this.ws.on("message", (message) => {
      try {
        const data = JSON.parse(message.toString()) as N2mEvent;
        this.logger.debug("received", data);

        switch (data.type) {
          case "init": {
            // One app per connection: a second init would leave the first
            // app (and its send interval) running, and one after clean()
            // would never be closed (a closing socket still delivers
            // messages).
            if (this.initialized || this.closed) {
              const why = this.closed ? "closed" : "already initialized";
              this.logger.warn("ignored init:", why);
              return;
            }
            this.initialized = true;
            const eventType = data.data.eventType ?? "sync";
            if (eventType !== "sync") {
              this.logger.warn("unsupported eventType", eventType);
              this.ws.close();
              return;
            }

            this.ws.send(
              json2emap({ type: "version", data: { version: this.version } }),
            );
            this.ws.send(
              json2emap({
                type: "initialData",
                data: {
                  id: this.id,
                  version: this.version,
                  serverId: init.serverId,
                },
              }),
            );

            if (this.version !== data.data.version) {
              this.ws.close();
              this.logger.info(
                "version mismatch",
                this.version,
                data.data.version,
              );
              return;
            }

            if (init.eventCountSolver) {
              this.eventSendInterval = setInterval(() => {
                if (this.events.length > 0 && init.eventCountSolver) {
                  const count = init.eventCountSolver(this.events.length);
                  for (let i = 0; i < count; i++) {
                    if (this.events.length > 0) {
                      const [sendEvent, ...rest] = this.events;
                      this.events = rest;
                      if (sendEvent) {
                        this.ws.send(
                          json2emap({ type: "sync", data: sendEvent }),
                        );
                      }
                    }
                  }
                }
              }, 10);
            }
            this.logicManager = new LogicManager(init.app, this.logger, {
              connectionId: this.id,
              ownerId: data.data.ownerId,
              lang: data.data.lang,
              authUrl: this.authUrl,
              platformApiUrl: init.platformApiUrl,
              defaultAuthenticationToken: init.defaultAuthenticationToken,
              // Passed in, not assigned afterwards: the app's first render and
              // its sync events happen inside the constructor.
              syncEventCallback: (event) => {
                if (init.eventCountSolver) {
                  this.events.push(event);
                } else {
                  this.ws.send(json2emap({ type: "sync", data: event }));
                }
              },
            });
            break;
          }
          default:
            break;
        }
      } catch (e) {
        this.logger.error(e);
      }
    });

    // Runs at most once: on close, and on the init timeout (whose ws.close()
    // then emits close again).
    const clean = () => {
      if (this.closed) return;
      this.closed = true;
      clearTimeout(initTimeout);
      this.logicManager?.close();
      this.logicManager = undefined;
      init.onClose(this);
      if (this.eventSendInterval) {
        clearInterval(this.eventSendInterval);
        this.eventSendInterval = undefined;
      }
      this.logger.info("close");
    };

    this.ws.on("close", clean);

    const initTimeout = setTimeout(() => {
      if (!this.logicManager) {
        this.logger.warn("initialize timeout");
        clean();
        this.ws.close();
      }
    }, 5000);
  }
}
