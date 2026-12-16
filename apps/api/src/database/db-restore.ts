import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import "dotenv/config";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("Error: Falta DATABASE_URL en el .env");
  process.exit(1);
}

const url = new URL(DATABASE_URL);
const user = url.username;
const dbName = url.pathname.slice(1);

const backupsDir = join(process.cwd(), "backups");
const argFile = process.argv[2];

let filePath: string;

if (argFile) {
  filePath = join(backupsDir, argFile);
} else {
  if (!existsSync(backupsDir)) {
    console.error("Error: No existe la carpeta backups/.");
    process.exit(1);
  }
  const files = readdirSync(backupsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .reverse();

  const latestFile = files[0];
  if (!latestFile) {
    console.error("Error: No hay archivos .sql en backups/.");
    process.exit(1);
  }
  filePath = join(backupsDir, latestFile);
}

if (!existsSync(filePath)) {
  console.error(`Error: No se encontró ${filePath}`);
  process.exit(1);
}

try {
  console.log(`Restaurando base de datos desde ${filePath}...`);
  const sql = readFileSync(filePath);
  execSync(`docker compose exec -T postgres psql -U "${user}" -d "${dbName}"`, {
    input: sql,
    stdio: ["pipe", "inherit", "inherit"],
    cwd: join(process.cwd(), "../.."),
  });
  console.log("Restauración completada con éxito.");
} catch (error) {
  console.error("Error al restaurar el backup:", error);
  process.exit(1);
}
