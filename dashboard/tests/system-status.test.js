import assert from "node:assert/strict";
import test from "node:test";

import { classifySystemStatus, fetchSystemStatus } from "../lib/system-status.js";

test("classifySystemStatus treats empty baseUrl as misconfigured", () => {
  assert.equal(classifySystemStatus({ baseUrl: "", ok: true }), "misconfigured");
});

test("classifySystemStatus treats undefined and null baseUrl values as misconfigured", () => {
  assert.equal(classifySystemStatus({ baseUrl: undefined, ok: true }), "misconfigured");
  assert.equal(classifySystemStatus({ baseUrl: null, ok: true }), "misconfigured");
});

test("classifySystemStatus treats valid baseUrl and ok:true as running", () => {
  assert.equal(classifySystemStatus({ baseUrl: "http://localhost:5678", ok: true }), "running");
});

test("classifySystemStatus treats ok:'protected' as protected", () => {
  assert.equal(classifySystemStatus({ baseUrl: "http://localhost:5678", ok: "protected" }), "protected");
});

test("classifySystemStatus treats ok:false as unreachable", () => {
  assert.equal(classifySystemStatus({ baseUrl: "http://localhost:5678", ok: false }), "unreachable");
});

test("fetchSystemStatus returns misconfigured when no base url exists", async () => {
  assert.deepEqual(await fetchSystemStatus(""), { status: "misconfigured" });
});

test("fetchSystemStatus returns running for healthy upstream responses", async () => {
  const payload = await fetchSystemStatus("http://localhost:5678", async () => ({ ok: true, status: 200 }));
  assert.deepEqual(payload, { status: "running", httpStatus: 200 });
});

test("fetchSystemStatus treats upstream requiring authentication as protected but healthy", async () => {
  const payload = await fetchSystemStatus("http://localhost:5678", async () => ({ ok: false, status: 401 }));
  assert.deepEqual(payload, { status: "protected", httpStatus: 401 });
});

test("fetchSystemStatus returns unreachable for network failures", async () => {
  const payload = await fetchSystemStatus("http://localhost:5678", async () => {
    throw new Error("connect ECONNREFUSED");
  });

  assert.equal(payload.status, "unreachable");
  assert.match(payload.reason, /ECONNREFUSED/);
});
