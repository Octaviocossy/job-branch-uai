import { execSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import "dotenv/config";

const MAX_BACKUPS = 7;

export function runDatabaseBackup() {
  const DATABASE_URL = process.env.DATABASE_URL;
  if (!DATABASE_URL) {
    throw new Error("Falta DATABASE_URL en el .env");
  }

  const url = new URL(DATABASE_URL);
  const user = url.username;
  const dbName = url.pathname.slice(1);

  const backupsDir = join(process.cwd(), "backups");
  if (!existsSync(backupsDir)) {
    mkdirSync(backupsDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const filePath = join(backupsDir, `backup-${timestamp}.sql`);

  const dump = execSync(
    `docker compose exec -T postgres pg_dump -U "${user}" -d "${dbName}" --clean --if-exists --no-owner`,
    {
      maxBuffer: 1024 * 1024 * 50,
      cwd: join(process.cwd(), "../.."),
    },
  );
  writeFileSync(filePath, dump);

  // Rotación: borra los más viejos si superan MAX_BACKUPS
  const files = readdirSync(backupsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .reverse();

  for (const oldFile of files.slice(MAX_BACKUPS)) {
    unlinkSync(join(backupsDir, oldFile));
  }

  return filePath;
}

// Permite seguir corriéndolo por consola con `pnpm db:backup`
if (require.main === module) {
  try {
    const file = runDatabaseBackup();
    console.log(`Backup completado con éxito en ${file}`);
  } catch (error) {
    console.error("Error al generar el backup:", error);
    process.exit(1);
  }
}
