"use client";

import { AlertCircle, FileText, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useChatAttachment } from "@/hooks/use-chat-attachment";
import { usePermissions } from "@/hooks/use-permissions";
import { EResult } from "@/models";

export interface ParsedAttachment {
  /** The name the file had when it was sent. */
  name: string;
  /** The name it is stored under. */
  fileName: string;
  isImage: boolean;
}

interface ChatAttachmentProps {
  applicationId: string;
  attachment: ParsedAttachment;
}

const BOX = "flex w-full items-center gap-2 rounded-lg border border-border bg-secondary/60 px-3 py-2 text-left text-foreground text-xs";

/** The browser cannot send the session's token from an `<img>` or a link, so the file is fetched and shown from an object URL. */
export function ChatAttachment({ applicationId, attachment }: ChatAttachmentProps) {
  const { canDo } = usePermissions();

  if (!canDo("viewChatAttachment")) {
    return (
      <p className={BOX}>
        <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="truncate font-medium">{attachment.name}</span>
      </p>
    );
  }

  return attachment.isImage ? <ImageAttachment applicationId={applicationId} attachment={attachment} /> : <FileAttachment applicationId={applicationId} attachment={attachment} />;
}

function ImageAttachment({ applicationId, attachment }: ChatAttachmentProps) {
  const { data } = useChatAttachment(applicationId, attachment.fileName, true);
  const url = useObjectUrl(data?.type === EResult.SUCCESS ? data.value : undefined);

  if (data?.type === EResult.ERROR) {
    return <UnavailableAttachment />;
  }

  if (!url) {
    return (
      <p className={BOX}>
        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
        <span className="truncate font-medium">{attachment.name}</span>
      </p>
    );
  }

  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg border border-border bg-secondary/40">
      {/* biome-ignore lint/performance/noImgElement: next/image cannot load an object URL */}
      <img src={url} alt={attachment.name} className="max-h-52 w-full object-cover transition-transform hover:scale-[1.01]" />
    </a>
  );
}

function FileAttachment({ applicationId, attachment }: ChatAttachmentProps) {
  const { data, isFetching, refetch } = useChatAttachment(applicationId, attachment.fileName, false);

  async function handleDownload() {
    const { data: result } = await refetch();

    if (result?.type === EResult.SUCCESS) {
      saveAs(result.value, attachment.name);
    }
  }

  return (
    <div className="space-y-1">
      <button type="button" onClick={handleDownload} disabled={isFetching} className={`${BOX} transition-colors hover:bg-secondary`}>
        {isFetching ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" /> : <FileText className="h-4 w-4 shrink-0 text-primary" />}
        <span className="truncate font-medium">{attachment.name}</span>
      </button>
      {data?.type === EResult.ERROR && !isFetching && <UnavailableAttachment />}
    </div>
  );
}

function UnavailableAttachment() {
  return (
    <p className="flex items-center gap-1.5 text-muted-foreground text-xs">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      Adjunto no disponible
    </p>
  );
}

function useObjectUrl(blob: Blob | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!blob) {
      return;
    }

    const created = URL.createObjectURL(blob);
    setUrl(created);

    return () => {
      URL.revokeObjectURL(created);
      setUrl(null);
    };
  }, [blob]);

  return url;
}

function saveAs(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // The browser may still read the URL after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
