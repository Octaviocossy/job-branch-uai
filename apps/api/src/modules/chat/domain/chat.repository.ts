import type { Message, SendMessageInput } from "@repo/models";

export const CHAT_REPOSITORY = Symbol("CHAT_REPOSITORY");

/** The two parties of a chat are the Application's Postulante and its Responsible Recruiter; anyone else gets null. */
export interface ChatRepository {
  isParty(applicationId: string, userId: string): Promise<boolean>;

  listMessages(applicationId: string, userId: string): Promise<Message[] | null>;

  sendMessage(applicationId: string, userId: string, input: SendMessageInput): Promise<Message | null>;
}
