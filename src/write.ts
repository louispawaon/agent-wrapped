import { randomUUID } from "node:crypto";
import { link, mkdir, rename, stat, unlink, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import { CliError } from "./errors.js";
import { validateSnapshot, type Snapshot } from "./snapshot.js";

export async function writeSnapshotAtomic(
  outputPath: string,
  snapshot: Snapshot,
  force: boolean,
): Promise<string> {
  const validated = validateSnapshot(snapshot);
  const destination = resolve(outputPath);
  const existing = await stat(destination).catch(() => null);

  if (existing?.isDirectory()) {
    throw new CliError(`Output path is a directory: ${destination}`);
  }
  if (existing !== null && !force) {
    throw new CliError(`Output file already exists: ${destination}. Use --force to replace it.`);
  }

  await mkdir(dirname(destination), { recursive: true });
  const temporary = `${destination}.tmp-${process.pid}-${randomUUID()}`;

  try {
    await writeFile(temporary, `${JSON.stringify(validated, null, 2)}\n`, { flag: "wx" });
    if (force) {
      await rename(temporary, destination);
    } else {
      await link(temporary, destination);
      await unlink(temporary);
    }
  } catch (error) {
    await unlink(temporary).catch(() => undefined);
    if (!force && (error as NodeJS.ErrnoException).code === "EEXIST") {
      throw new CliError(`Output file already exists: ${destination}. Use --force to replace it.`);
    }
    throw error;
  }

  return destination;
}
