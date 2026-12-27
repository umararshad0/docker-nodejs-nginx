
const { test } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const app = require("../app");

test("GET /health returns healthy status", async () => {
  const response = await request(app).get("/health");

  assert.strictEqual(response.status, 200);
  assert.deepStrictEqual(response.body, { status: "ok" });
});

test("GET / returns application information", async () => {
  const response = await request(app).get("/");

  assert.strictEqual(response.status, 200);
  assert.strictEqual(
    response.body.message,
    "Hello from the Node.js container!"
  );
  assert.strictEqual(response.body.port, 3000);
  assert.ok(response.body.hostname);
});

