import { realpathSync } from "node:fs";
import path from "node:path";

export function getDefaultDataRoot(cwd = process.cwd()) {
  return path.resolve(cwd, "..", "data");
}

export function resolveLocalMediaPath(filePath, dataRoot = process.env.DATA_PATH ?? getDefaultDataRoot()) {
  if (typeof filePath !== "string" || filePath.trim() === "") {
    throw new Error("path query param is required.");
  }

  const mediaRoot = path.resolve(dataRoot, "media");
  const resolvedPath = path.resolve(mediaRoot, filePath);

  if (resolvedPath !== mediaRoot && !resolvedPath.startsWith(`${mediaRoot}${path.sep}`)) {
    throw new Error("path must stay within data/media.");
  }

  const realMediaRoot = realpathSync(mediaRoot);
  const realPath = realpathSync(resolvedPath);

  if (realPath !== realMediaRoot && !realPath.startsWith(`${realMediaRoot}${path.sep}`)) {
    throw new Error("path must stay within data/media.");
  }

  return realPath;
}

export function detectContentType(filePath) {
  const extension = path.extname(filePath).toLowerCase();

  switch (extension) {
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".png":
      return "image/png";
    case ".webp":
      return "image/webp";
    case ".gif":
      return "image/gif";
    case ".svg":
    case ".svgz":
      return "image/svg+xml";
    default:
      return "application/octet-stream";
  }
}
