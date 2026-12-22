/** Raised when a backup file is missing, altered or unreadable. Its message carries the reason and is safe to show. */
export class InvalidBackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidBackupError";
  }
}

/** Raised when a verified backup could not be written back. It says nothing about the cause, whose message may carry row values. */
export class RestoreFailedError extends Error {
  constructor() {
    super("No se pudo restaurar el respaldo. La base de datos no cambió.");
    this.name = "RestoreFailedError";
  }
}
