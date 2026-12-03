import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const testsDirectory = dirname(fileURLToPath(import.meta.url));
const testFiles = readdirSync(testsDirectory)
  .filter((file) => file.endsWith(".test.js"))
  .sort();

for (const testFile of testFiles) {
  const result = spawnSync(process.execPath, [
    "--experimental-specifier-resolution=node",
    join(testsDirectory, testFile),
  ], { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
