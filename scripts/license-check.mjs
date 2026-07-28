import { readFile } from "node:fs/promises";

const [license, packageText] = await Promise.all([
  readFile("LICENSE", "utf8"),
  readFile("package.json", "utf8"),
]);
const packageJson = JSON.parse(packageText);

if (
  !license.includes("MIT License") ||
  !license.includes("Permission is hereby granted")
) {
  throw new Error("LICENSE is not a complete MIT license.");
}

if (packageJson.license !== "MIT") {
  throw new Error("package.json must declare the MIT license.");
}

console.log("MIT license declaration and text are present.");
