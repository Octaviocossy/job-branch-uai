import { extname } from "node:path";

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".zip": "application/zip",
  ".rar": "application/vnd.rar",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

/** `<uuid><allowed extension>`: the only shape `AttachmentStorage` writes, so nothing else may reach the file system. */
const STORED_NAME = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(?:pdf|docx|zip|rar|png|jpe?g|webp)$/;

/** The lowercase extension of an uploaded file, or null when that type is not allowed. */
export function allowedExtension(originalName: string): string | null {
  const extension = extname(originalName).toLowerCase();

  return extension in CONTENT_TYPES ? extension : null;
}

/** The type an attachment is served with: from the allow-list, never from the client. Null for a name the storage never wrote. */
export function storedContentType(fileName: string): string | null {
  return STORED_NAME.test(fileName) ? (CONTENT_TYPES[extname(fileName)] ?? null) : null;
}
