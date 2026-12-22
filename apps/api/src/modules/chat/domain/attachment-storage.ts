export const ATTACHMENT_STORAGE = Symbol("ATTACHMENT_STORAGE");

/** Files sent in a chat, kept apart per Application: the folder, not the message text, says whose file it is. */
export interface AttachmentStorage {
  /** Returns the stored file name. */
  save(applicationId: string, extension: string, content: Buffer): Promise<string>;
  read(applicationId: string, fileName: string): Promise<Buffer | null>;
  delete(applicationId: string, fileName: string): Promise<void>;
}
