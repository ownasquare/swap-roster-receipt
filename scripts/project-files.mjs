import { readdir, readFile, stat } from "node:fs/promises";
import { extname, join, relative } from "node:path";

const EXCLUDED_DIRECTORIES = new Set([
  ".git",
  "dist",
  "node_modules",
  "playwright-report",
  "test-results",
]);

const TEXT_EXTENSIONS = new Set([
  ".css",
  ".html",
  ".json",
  ".md",
  ".mdc",
  ".mjs",
  ".ts",
  ".txt",
  ".yml",
  ".yaml",
]);

export async function listProjectFiles(root = process.cwd(), directory = root) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (entry.isDirectory() && EXCLUDED_DIRECTORIES.has(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listProjectFiles(root, path)));
    } else if (entry.isFile()) {
      files.push(relative(root, path));
    }
  }

  return files.sort();
}

export async function readProjectText(file, root = process.cwd()) {
  return readFile(join(root, file), "utf8");
}

export function isTextProjectFile(file) {
  return TEXT_EXTENSIONS.has(extname(file));
}

export async function fileExists(file, root = process.cwd()) {
  try {
    return (await stat(join(root, file))).isFile();
  } catch {
    return false;
  }
}
