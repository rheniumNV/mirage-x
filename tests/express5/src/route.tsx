// Not run: `tsc` checks that an app of express 5 (typed by @types/express 5)
// can be passed to route(), as the README sets it up.
import http from "node:http";

import {
  Logger,
  MirageXServer,
  type MirageXServerConfig,
} from "@mirage-x/server";
import express from "express";
import { WebSocketServer } from "ws";

declare const config: MirageXServerConfig;

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });
app.use(express.json());

const mirageX = new MirageXServer(
  () => <></>,
  new Logger({ contextName: "test", logLevel: "info" }),
  config,
);
mirageX.route(app, wss);
mirageX.route(express.Router(), wss);
