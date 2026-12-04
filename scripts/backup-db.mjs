import fs from "node:fs";
import path from "node:path";

const sourceDb = path.resolve(process.cwd(), "prisma", "dev.db");
const backupDir = path.resolve(process.cwd(), "storage", "backups");

if (!fs.existsSync(sourceDb)) {
  console.error(`No SQLite database found at ${sourceDb}`);
  process.exit(1);
}

fs.mkdirSync(backupDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const target = path.join(backupDir, `vybex-db-${stamp}.db`);
fs.copyFileSync(sourceDb, target);
console.log(`Database backup created: ${target}`);
