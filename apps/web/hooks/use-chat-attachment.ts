import { useQuery } from "@tanstack/react-query";
import { EResult } from "@/models";
import { chat_service } from "@/services/chat.service";

export const useChatAttachment = (applicationId: string, fileName: string, enabled: boolean) =>
  useQuery({
    queryKey: ["chat", applicationId, "attachments", fileName] as const,
    queryFn: ({ signal }) => chat_service.getAttachment(applicationId, fileName, signal),
    enabled,
    // A stored file never changes; a failed download may be retried.
    staleTime: (query) => (query.state.data?.type === EResult.SUCCESS ? Number.POSITIVE_INFINITY : 0),
  });
