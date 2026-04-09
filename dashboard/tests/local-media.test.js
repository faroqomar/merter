import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { detectContentType, getDefaultDataRoot, resolveLocalMediaPath } from "../lib/local-media.js";

test("getDefaultDataRoot resolves the repo data directory from the dashboard workspace", () => {
  const cwd = path.resolve(process.cwd());
  const expected = path.resolve(cwd, "..", "data");
  assert.equal(getDefaultDataRoot(cwd), expected);
});

test("resolveLocalMediaPath only allows real files under data/media", () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "dashboard-media-"));
  const dataRoot = path.join(workspace, "data");
  const mediaRoot = path.join(dataRoot, "media");
  const catalogsRoot = path.join(dataRoot, "catalogs");
  const validPath = path.join(mediaRoot, "casual", "photo.jpg");
  const outsidePath = path.join(workspace, "outside.jpg");

  fs.mkdirSync(path.dirname(validPath), { recursive: true });
  fs.mkdirSync(catalogsRoot, { recursive: true });
  fs.writeFileSync(validPath, "ok");
  fs.writeFileSync(path.join(catalogsRoot, "file.pdf"), "pdf");
  fs.writeFileSync(outsidePath, "outside");
  fs.symlinkSync(outsidePath, path.join(mediaRoot, "escape.jpg"));

  try {
    assert.equal(resolveLocalMediaPath("casual/photo.jpg", dataRoot), fs.realpathSync(validPath));
    assert.throws(() => resolveLocalMediaPath(path.join(dataRoot, "catalogs", "file.pdf"), dataRoot), /data\/media/);
    assert.throws(() => resolveLocalMediaPath("../media/../catalogs/file.pdf", dataRoot), /data\/media/);
    assert.throws(() => resolveLocalMediaPath("", dataRoot), /path query param is required/);
    assert.throws(() => resolveLocalMediaPath("escape.jpg", dataRoot), /data\/media/);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test("detectContentType maps common image types", () => {
  assert.equal(detectContentType("photo.jpg"), "image/jpeg");
  assert.equal(detectContentType("photo.png"), "image/png");
  assert.equal(detectContentType("graphic.svg"), "image/svg+xml");
  assert.equal(detectContentType("photo.unknown"), "application/octet-stream");
});
