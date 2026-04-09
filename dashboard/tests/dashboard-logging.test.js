import assert from "node:assert/strict";
import test from "node:test";

import { emitDashboardLog, logDashboardEvent } from "../lib/dashboard-logging.js";

test("emitDashboardLog returns structured dashboard records", () => {
  const record = emitDashboardLog("dashboard.navigation", "dashboard.navigation.clicked", "INFO", {
    route: "/review",
  });

  assert.equal(record.component, "dashboard.navigation");
  assert.equal(record.event, "dashboard.navigation.clicked");
  assert.equal(record.level, "INFO");
  assert.equal(record.route, "/review");
  assert.equal(typeof record.timestamp, "string");
});

test("logDashboardEvent writes a JSON log line", () => {
  const logged = [];
  const originalLog = console.log;
  console.log = (value) => logged.push(value);

  try {
    const record = logDashboardEvent("dashboard.overview", "dashboard.overview.activity.clicked", "INFO", {
      post_id: "post_123",
    });

    assert.equal(record.post_id, "post_123");
    assert.equal(logged.length, 1);

    const payload = JSON.parse(logged[0]);
    assert.equal(payload.component, "dashboard.overview");
    assert.equal(payload.event, "dashboard.overview.activity.clicked");
    assert.equal(payload.level, "INFO");
    assert.equal(payload.post_id, "post_123");
  } finally {
    console.log = originalLog;
  }
});

test("logDashboardEvent writes WARN and ERROR levels to stderr", () => {
  const logged = [];
  const originalError = console.error;
  console.error = (value) => logged.push(value);

  try {
    logDashboardEvent("dashboard.system", "dashboard.system_status.degraded", "warn", {
      status: "protected",
    });

    assert.equal(logged.length, 1);
    const payload = JSON.parse(logged[0]);
    assert.equal(payload.level, "WARN");
    assert.equal(payload.status, "protected");
  } finally {
    console.error = originalError;
  }
});
