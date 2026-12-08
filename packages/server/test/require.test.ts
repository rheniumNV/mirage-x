import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { it } from "node:test";

// A CommonJS project loads the package with require() (Node's require(esm));
// this needs the "default" condition in exports. Reads the built dist/.
it("can be loaded with require()", () => {
  const require = createRequire(import.meta.url);
  const mod = require("@mirage-x/server") as Record<string, unknown>;
  assert.ok(Object.keys(mod).length > 0);
});
