import test from "node:test";
import assert from "node:assert/strict";
import { createRealtimeServer } from "../server.js";
import { signAuthToken } from "../utils/security.js";

let server;
let baseUrl;

test.before(async () => {
  process.env.JWT_SECRET = "integration_test_secret_key";
  process.env.ADMIN_KEY = "test_admin_key_999";
  delete process.env.GEMINI_API_KEY;

  const built = createRealtimeServer();
  server = built.server;
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("GET / and GET /api/health return operational status", async () => {
  const resRoot = await fetch(`${baseUrl}/`);
  assert.equal(resRoot.status, 200);
  const rootJson = await resRoot.json();
  assert.equal(rootJson.ok, true);

  const resHealth = await fetch(`${baseUrl}/api/health`);
  assert.equal(resHealth.status, 200);
  const healthJson = await resHealth.json();
  assert.equal(healthJson.ok, true);
  assert.equal(healthJson.aiConfigured, false);
});

test("Auth & RBAC guard reject unauthorized and wrong-role requests", async () => {
  const noAuth = await fetch(`${baseUrl}/api/requests/my`);
  assert.equal(noAuth.status, 401);

  const noAdmin = await fetch(`${baseUrl}/api/admin/summary`);
  assert.equal(noAdmin.status, 401);

  const userToken = signAuthToken({ id: "507f1f77bcf86cd799439011", role: "USER", email: "u@test.com" });
  const userOnAdmin = await fetch(`${baseUrl}/api/admin/summary`, {
    headers: { Authorization: `Bearer ${userToken}` }
  });
  assert.equal(userOnAdmin.status, 403);

  const userOnDonor = await fetch(`${baseUrl}/api/donors/me`, {
    headers: { Authorization: `Bearer ${userToken}` }
  });
  assert.equal(userOnDonor.status, 403);
});

test("Validation rejects malformed inputs cleanly before DB queries", async () => {
  const badReg = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Test", phone: "123", email: "not-an-email" })
  });
  assert.equal(badReg.status, 400);

  const badDonor = await fetch(`${baseUrl}/api/donors/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Donor",
      bloodGroup: "INVALID",
      email: "d@test.com",
      phone: "9876543210",
      location: "Madurai"
    })
  });
  assert.equal(badDonor.status, 400);

  const badMatch = await fetch(`${baseUrl}/api/donors/match`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bloodGroup: "Z+" })
  });
  assert.equal(badMatch.status, 400);
});

test("AI endpoints return clean 503 when GEMINI_API_KEY is unset and validate missing input", async () => {
  const emptyChat = await fetch(`${baseUrl}/api/ai/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "" })
  });
  assert.equal(emptyChat.status, 400);

  const chatNoKey = await fetch(`${baseUrl}/api/ai/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Who can donate to O+?" })
  });
  assert.equal(chatNoKey.status, 503);
});

test("Admin login rejects invalid adminKey and issues JWT for valid adminKey", async () => {
  const badAdmin = await fetch(`${baseUrl}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ adminKey: "wrong_key" })
  });
  assert.equal(badAdmin.status, 403);

  const okAdmin = await fetch(`${baseUrl}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ adminKey: "test_admin_key_999" })
  });
  assert.equal(okAdmin.status, 200);
  const okJson = await okAdmin.json();
  assert.ok(okJson.token);
  assert.equal(okJson.admin.role, "ADMIN");
});

test("Socket.IO polling handshake returns 200 sid payload instead of 404", async () => {
  const res = await fetch(`${baseUrl}/socket.io/?EIO=4&transport=polling`);
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.ok(text.includes('"sid"'));
});
