import type { Message, SendMessageInput, TResult } from "@/models";
import { api } from "@/utilities/api.utility";

export type SendMessagePayload = SendMessageInput & {
  file?: File | null;
};

function buildMessageBody(input: SendMessagePayload): SendMessageInput | FormData {
  if (!input.file) {
    return {
      contenido: input.contenido,
    };
  }

  const formData = new FormData();
  formData.append("contenido", input.contenido);
  formData.append("file", input.file);

  return formData;
}

export const chat_service = {
  listMessages: (applicationId: string, signal?: AbortSignal): Promise<TResult<Message[]>> => api.get<Message[]>(`/chat/${applicationId}/messages`, undefined, signal),

  sendMessage: (applicationId: string, input: SendMessagePayload): Promise<TResult<Message>> => {
    const body = buildMessageBody(input);

    return api.post<SendMessageInput | FormData, Message>(`/chat/${applicationId}/messages`, body);
  },

  getAttachment: (applicationId: string, fileName: string, signal?: AbortSignal): Promise<TResult<Blob>> =>
    api.getBlob(`/chat/${applicationId}/attachments/${encodeURIComponent(fileName)}`, signal),
};
