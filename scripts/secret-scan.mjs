import {
  isTextProjectFile,
  listProjectFiles,
  readProjectText,
} from "./project-files.mjs";

const secretPatterns = [
  {
    label: "private key",
    pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  },
  { label: "AWS access key", pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: "GitHub token", pattern: /\bgh[pousr]_[A-Za-z0-9_]{30,}\b/ },
  { label: "OpenAI key", pattern: /\bsk-[A-Za-z0-9_-]{32,}\b/ },
  {
    label: "hard-coded credential",
    pattern:
      /\b(?:api[_-]?key|client[_-]?secret|password)\s*[:=]\s*["'][^"' \n]{12,}["']/i,
  },
];

const files = (await listProjectFiles()).filter(
  (file) => isTextProjectFile(file) && file !== "scripts/secret-scan.mjs",
);
const failures = [];

for (const file of files) {
  const text = await readProjectText(file);
  for (const secret of secretPatterns) {
    if (secret.pattern.test(text)) failures.push(`${file}: ${secret.label}`);
  }
}

if (failures.length > 0) {
  throw new Error(`Potential secret found:\n${failures.join("\n")}`);
}

console.log(`Secret scan passed for ${files.length} project files.`);
