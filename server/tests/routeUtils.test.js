import test from "node:test";
import assert from "node:assert/strict";
import {
  fail, ok, hash, normalizeEmail, validEmail, validPassword, asyncHandler,
} from "../src/routes/routeUtils.js";

test("fail creates an Error with HTTP status", () => {
  const error = fail(400, "Invalid input");
  assert.ok(error instanceof Error);
  assert.equal(error.status, 400);
  assert.equal(error.message, "Invalid input");
});

test("ok returns the standard success response", () => {
  const payload = { name: "Test product" };
  const res = { json: body => body };
  assert.deepEqual(ok(res, payload), { success: true, data: payload });
});

test("hash generates the expected SHA-256 digest", () => {
  assert.equal(hash("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.notEqual(hash("abc"), hash("abcd"));
});

test("normalizeEmail trims and lowercases", () => {
  assert.equal(normalizeEmail("  TEST@Example.COM  "), "test@example.com");
  assert.equal(normalizeEmail(null), "");
});

test("validEmail accepts email and rejects malformed input", () => {
  assert.equal(validEmail("test@example.com"), true);
  for (const value of ["", "bad", "test@", "a b@example.com", null, 123]) {
    assert.equal(validEmail(value), false);
  }
});

test("validPassword enforces minimum length and maximum byte length", () => {
  assert.equal(validPassword("12345678"), true);
  assert.equal(validPassword("short"), false);
  assert.equal(validPassword("a".repeat(72)), true);
  assert.equal(validPassword("a".repeat(73)), false);
  assert.equal(validPassword("é".repeat(37)), false);
  assert.equal(validPassword(null), false);
});

test("asyncHandler runs successful handlers", async () => {
  let called = false;
  const handler = asyncHandler(async (req, res) => { called = true; return req.value; });
  assert.equal(await handler({ value: 42 }, {}, () => assert.fail("next called")), 42);
  assert.equal(called, true);
});

test("asyncHandler forwards an async error", async () => {
  const error = new Error("Test failure");
  let received;
  await asyncHandler(async () => { throw error; })({}, {}, e => { received = e; });
  assert.equal(received, error);
});
