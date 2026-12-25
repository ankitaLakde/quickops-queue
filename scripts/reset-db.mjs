// Deletes the local database so the next start loads seed.json again.
import { rmSync } from "node:fs";
import path from "node:path";

const file = process.env.QUICKOPS_DB_PATH ?? path.join(process.cwd(), "data", "quickops.db");
for (const suffix of ["", "-wal", "-shm"]) rmSync(file + suffix, { force: true });
console.log(`Removed ${file}`);
