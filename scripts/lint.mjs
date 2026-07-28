import {
  isTextProjectFile,
  listProjectFiles,
  readProjectText,
} from "./project-files.mjs";

const files = (await listProjectFiles()).filter(
  (file) =>
    isTextProjectFile(file) &&
    file !== "scripts/lint.mjs" &&
    (file.startsWith("src/") ||
      file.startsWith("tests/") ||
      file.startsWith("scripts/")),
);

const rules = [
  { label: "debugger statement", pattern: /\bdebugger\b/ },
  { label: "TypeScript suppression", pattern: /@ts-(?:ignore|nocheck)/ },
  { label: "explicit any type", pattern: /:\s*any\b|<any>/ },
  { label: "dynamic code execution", pattern: /\beval\s*\(|new Function\s*\(/ },
  { label: "unfinished marker", pattern: /\b(?:TODO|FIXME|HACK)\b/ },
];

const failures = [];
for (const file of files) {
  const text = await readProjectText(file);
  for (const rule of rules) {
    if (rule.pattern.test(text)) failures.push(`${file}: ${rule.label}`);
  }
}

if (failures.length > 0) {
  throw new Error(`Lint policy failed:\n${failures.join("\n")}`);
}

console.log(`Lint policy passed for ${files.length} source and test files.`);
