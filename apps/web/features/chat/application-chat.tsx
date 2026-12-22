"use client";

import type { ChangeEvent, FormEvent, KeyboardEvent } from "react";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  FileText,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Paperclip,
  Smile,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useChatMessages } from "@/hooks/use-chat-messages";
import { useSendMessage } from "@/hooks/use-send-message";
import { EResult } from "@/models";
import { cn } from "@/utilities/tailwind.utility";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_EXTENSIONS = [
  ".pdf",
  ".docx",
  ".zip",
  ".rar",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
];

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/zip",
  "application/x-rar-compressed",
  "application/vnd.rar",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const QUICK_EMOJIS = [
  "👍",
  "👏",
  "🙌",
  "🔥",
  "💡",
  "✅",
  "😊",
  "🤝",
  "🚀",
  "📅",
  "💻",
  "🙏",
  "❓",
  "🎉",
];

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:3001";

interface ApplicationChatProps {
  applicationId: string;
  /** Whether the Persona may send messages; without it the chat is read-only. */
  canCompose: boolean;
  currentUserId: string;
  currentUserName?: string;
  otherPartyName?: string;
  otherPartySubtitle?: string;
  defaultMinimized?: boolean;
}

interface ParsedAttachment {
  name: string;
  url: string;
  isImage: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.[0] ?? "";
  const second =
    parts.length > 1 ? (parts[1]?.[0] ?? "") : (parts[0]?.[1] ?? "");
  return (first + second).toUpperCase();
}

function formatDayLabel(dateInput: string | Date): string {
  const date = new Date(dateInput);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (isSameDay(date, today)) return "HOY";
  if (isSameDay(date, yesterday)) return "AYER";

  return date
    .toLocaleDateString("es-AR", {
      day: "numeric",
      month: "short",
      year: date.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
    })
    .toUpperCase();
}

function formatTime(dateInput: string | Date): string {
  return new Date(dateInput).toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isImageFile(file: File): boolean {
  return file.type.startsWith("image/");
}

function parseMessageContent(content: string): {
  text: string;
  attachment: ParsedAttachment | null;
} {
  const match = content.match(/\[Archivo:\s*(.+?)\]\((\/uploads\/chat\/.+?)\)/);
  if (!match) {
    return { text: content, attachment: null };
  }

  const name = match[1]?.trim() ?? "archivo";
  const rawUrl = match[2]?.trim() ?? "";
  const url = rawUrl.startsWith("http") ? rawUrl : `${API_BASE_URL}${rawUrl}`;
  const isImage =
    /\.(png|jpe?g|webp)$/i.test(name) || /\.(png|jpe?g|webp)$/i.test(rawUrl);
  const text = content.replace(match[0], "").trim();

  return {
    text,
    attachment: { name, url, isImage },
  };
}

type DeliveryReceipt = "sent" | "delivered" | "read";

function getMessageReceipt(message: unknown): DeliveryReceipt {
  if (!message || typeof message !== "object") return "delivered";
  const record = message as Record<string, unknown>;

  if (
    record.leido === true ||
    record.read === true ||
    Boolean(record.leidoAt) ||
    Boolean(record.readAt)
  ) {
    return "read";
  }

  if (record.id) {
    return "delivered";
  }

  return "sent";
}

function WhatsAppTicks({ receipt }: { receipt: DeliveryReceipt }) {
  if (receipt === "sent") {
    return (
      <span
        title="Enviado"
        className="inline-flex items-center text-muted-foreground"
      >
        <Check className="h-3.5 w-3.5" />
      </span>
    );
  }

  if (receipt === "read") {
    return (
      <span title="Leído" className="inline-flex items-center text-sky-500">
        <CheckCheck className="h-3.5 w-3.5" />
      </span>
    );
  }

  return (
    <span
      title="Entregado"
      className="inline-flex items-center text-muted-foreground"
    >
      <CheckCheck className="h-3.5 w-3.5" />
    </span>
  );
}

export function ApplicationChat({
  applicationId,
  canCompose,
  currentUserId,
  currentUserName = "Vos",
  otherPartyName = "Contacto del proceso",
  otherPartySubtitle = "Canal directo entre recruiter y postulante",
  defaultMinimized = false,
}: ApplicationChatProps) {
  const [isMinimized, setIsMinimized] = useState(defaultMinimized);
  const [contenido, setContenido] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const messagesQuery = useChatMessages(applicationId);
  const sendMessage = useSendMessage(applicationId);

  const messages =
    messagesQuery.data?.type === EResult.SUCCESS
      ? messagesQuery.data.value
      : [];

  const loadError =
    messagesQuery.data?.type === EResult.ERROR
      ? messagesQuery.data.value.getUserMessage()
      : undefined;

  const sendError =
    localError ??
    (sendMessage.data?.type === EResult.ERROR
      ? sendMessage.data.value.getUserMessage()
      : undefined);

  useEffect(() => {
    if (isMinimized) return;

    const container = messagesContainerRef.current;
    if (!container) return;

    container.scrollTo({
      top: container.scrollHeight,
      behavior: "smooth",
    });
  }, [messages.length, isMinimized]);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  function clearAttachment() {
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImagePreviewUrl(null);
    setAttachedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setLocalError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const hasValidExtension = ALLOWED_EXTENSIONS.some((ext) =>
      lowerName.endsWith(ext),
    );
    const hasValidMime = ALLOWED_MIME_TYPES.has(file.type) || hasValidExtension;

    if (!hasValidMime) {
      setLocalError(
        "Formato no autorizado. Usá PDF, DOCX, ZIP, RAR, PNG, JPG o WEBP.",
      );
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setLocalError("El archivo supera el límite máximo permitido de 10 MB.");
      event.target.value = "";
      return;
    }

    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }

    setAttachedFile(file);
    if (isImageFile(file)) {
      setImagePreviewUrl(URL.createObjectURL(file));
    } else {
      setImagePreviewUrl(null);
    }
  }

  function handleInsertEmoji(emoji: string) {
    setLocalError(null);
    const textarea = textareaRef.current;

    if (!textarea) {
      setContenido((prev) => `${prev}${emoji}`);
      setShowEmojiPicker(false);
      return;
    }

    const start = textarea.selectionStart ?? contenido.length;
    const end = textarea.selectionEnd ?? contenido.length;
    const nextValue = contenido.slice(0, start) + emoji + contenido.slice(end);

    setContenido(nextValue);
    setShowEmojiPicker(false);

    requestAnimationFrame(() => {
      textarea.focus();
      const nextCursor = start + emoji.length;
      textarea.setSelectionRange(nextCursor, nextCursor);
    });
  }

  function submitMessage() {
    setLocalError(null);
    const texto = contenido.trim();

    if ((!texto && !attachedFile) || sendMessage.isPending) return;

    const finalText =
      texto || (attachedFile ? `Adjunto: ${attachedFile.name}` : "");

    const payload = attachedFile
      ? ({
          contenido: finalText,
          file: attachedFile,
        } as Parameters<typeof sendMessage.mutate>[0])
      : { contenido: finalText };

    sendMessage.mutate(payload, {
      onSuccess: (result) => {
        if (result.type === EResult.SUCCESS) {
          setContenido("");
          clearAttachment();
          setShowEmojiPicker(false);
        }
      },
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitMessage();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submitMessage();
    }
  }

  const canSend =
    Boolean(contenido.trim() || attachedFile) && !sendMessage.isPending;

  return (
    <div
      className={cn(
        "fixed right-6 bottom-0 z-50 flex flex-col overflow-hidden rounded-t-xl border border-border border-b-0 bg-card shadow-2xl transition-all duration-200",
        isMinimized ? "w-80" : "h-140 w-97.5 sm:w-107.5",
      )}
    >
      {/* Header clickeable estilo LinkedIn */}
      <button
        type="button"
        onClick={() => setIsMinimized((prev) => !prev)}
        className="flex w-full items-center justify-between border-border border-b bg-card px-3.5 py-2.5 text-left transition-colors hover:bg-secondary/40"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="relative shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 font-semibold text-primary text-xs">
              {getInitials(otherPartyName)}
            </div>
            <span className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-card" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate font-semibold text-foreground text-sm">
                {otherPartyName}
              </h2>
              {messages.length > 0 && (
                <span className="shrink-0 rounded-full bg-secondary px-1.5 py-0.5 font-medium text-[10px] text-muted-foreground">
                  {messages.length}
                </span>
              )}
            </div>
            <p className="truncate text-muted-foreground text-xs">
              {otherPartySubtitle}
            </p>
          </div>
        </div>

        <span
          aria-label={isMinimized ? "Expandir chat" : "Minimizar chat"}
          className="ml-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          {isMinimized ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </span>
      </button>

      {/* Cuerpo del chat */}
      {!isMinimized && (
        <>
          <div
            ref={messagesContainerRef}
            className="flex-1 overflow-y-auto px-3.5 py-3"
          >
            {messagesQuery.isPending ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground text-sm">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                <span>Cargando conversación...</span>
              </div>
            ) : loadError ? (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-destructive text-sm">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{loadError}</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <p className="font-semibold text-foreground text-sm">
                  {canCompose ? "Iniciá la conversación" : "Todavía no hay mensajes"}
                </p>
                {canCompose && (
                  <p className="mt-1 max-w-60 text-muted-foreground text-xs">
                    Escribí un mensaje, enviá emojis o compartí archivos del
                    proceso.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                {messages.map((message, index) => {
                  const isMine = message.usuarioId === currentUserId;
                  const prevMessage =
                    index > 0 ? messages[index - 1] : undefined;

                  const currentDay = formatDayLabel(message.createdAt);
                  const prevDay = prevMessage
                    ? formatDayLabel(prevMessage.createdAt)
                    : null;
                  const showDaySeparator = currentDay !== prevDay;

                  const isGrouped =
                    !showDaySeparator &&
                    prevMessage?.usuarioId === message.usuarioId;

                  const senderName = isMine ? currentUserName : otherPartyName;
                  const receipt = getMessageReceipt(message);
                  const { text, attachment } = parseMessageContent(
                    message.contenido,
                  );

                  return (
                    <div key={message.id}>
                      {showDaySeparator && (
                        <div className="my-3.5 flex items-center gap-3">
                          <div className="h-px flex-1 bg-border" />
                          <span className="font-semibold text-[10px] text-muted-foreground tracking-wider">
                            {currentDay}
                          </span>
                          <div className="h-px flex-1 bg-border" />
                        </div>
                      )}

                      <div
                        className={cn(
                          "group flex items-start gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-secondary/40",
                          !isGrouped && "mt-1.5",
                        )}
                      >
                        {isGrouped ? (
                          <div className="w-8 shrink-0 pt-0.5 text-right text-[10px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                            {formatTime(message.createdAt)}
                          </div>
                        ) : (
                          <div
                            className={cn(
                              "flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-semibold text-xs",
                              isMine
                                ? "bg-primary text-primary-foreground"
                                : "bg-secondary text-foreground ring-1 ring-border",
                            )}
                          >
                            {getInitials(senderName)}
                          </div>
                        )}

                        <div className="min-w-0 flex-1 space-y-1.5">
                          {!isGrouped && (
                            <div className="mb-0.5 flex items-baseline gap-1.5">
                              <span className="font-semibold text-foreground text-xs">
                                {senderName}
                              </span>
                              <span className="text-[11px] text-muted-foreground">
                                · {formatTime(message.createdAt)}
                              </span>
                            </div>
                          )}

                          {text && (
                            <p className="whitespace-pre-wrap wrap-break-word text-foreground/90 text-sm leading-relaxed">
                              {text}
                            </p>
                          )}

                          {attachment &&
                            (attachment.isImage ? (
                              <a
                                href={attachment.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block overflow-hidden rounded-lg border border-border bg-secondary/40"
                              >
                                <img
                                  src={attachment.url}
                                  alt={attachment.name}
                                  className="max-h-52 w-full object-cover transition-transform hover:scale-[1.01]"
                                />
                              </a>
                            ) : (
                              <a
                                href={attachment.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-2 rounded-lg border border-border bg-secondary/60 px-3 py-2 text-xs text-foreground transition-colors hover:bg-secondary"
                              >
                                <FileText className="h-4 w-4 shrink-0 text-primary" />
                                <span className="truncate font-medium">
                                  {attachment.name}
                                </span>
                              </a>
                            ))}
                        </div>

                        {isMine && (
                          <div className="flex shrink-0 items-center gap-1 self-end pb-0.5">
                            <span className="text-[10px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                              {formatTime(message.createdAt)}
                            </span>
                            <WhatsAppTicks receipt={receipt} />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Composer */}
          {canCompose && (
            <form
              onSubmit={handleSubmit}
              className="relative border-border border-t bg-card transition-colors focus-within:border-t-2 focus-within:border-t-primary"
            >
              {showEmojiPicker && (
                <div className="mx-2.5 mt-2 rounded-lg border border-border bg-card p-2 shadow-lg">
                  <div className="mb-1.5 flex items-center justify-between px-1">
                    <span className="font-medium text-[11px] text-muted-foreground">
                      Emojis rápidos
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowEmojiPicker(false)}
                      className="rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                      aria-label="Cerrar emojis"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-7 gap-1">
                    {QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => handleInsertEmoji(emoji)}
                        className="flex h-8 w-full items-center justify-center rounded-md text-base transition-colors hover:bg-secondary"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {attachedFile && (
                <div className="mx-2.5 mt-2 flex items-center justify-between gap-2 rounded-lg border border-border bg-secondary/50 p-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {imagePreviewUrl ? (
                      <img
                        src={imagePreviewUrl}
                        alt={attachedFile.name}
                        className="h-10 w-10 shrink-0 rounded-md object-cover ring-1 ring-border"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <FileText className="h-4 w-4" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground text-xs">
                        {attachedFile.name}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {formatFileSize(attachedFile.size)} · máx. 10 MB
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={clearAttachment}
                    className="shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                    aria-label="Quitar adjunto"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <div className="p-2.5 pb-1.5">
                <textarea
                  ref={textareaRef}
                  rows={2}
                  value={contenido}
                  onChange={(event) => {
                    setLocalError(null);
                    setContenido(event.target.value);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder="Escribí un mensaje..."
                  maxLength={4000}
                  disabled={sendMessage.isPending}
                  className="w-full resize-none rounded-lg bg-secondary/50 px-3 py-2 text-foreground text-sm placeholder:text-muted-foreground focus:bg-secondary/70 focus:outline-none"
                />
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept={ALLOWED_EXTENSIONS.join(",")}
                onChange={handleFileChange}
                className="hidden"
              />

              <div className="flex items-center justify-between border-border/60 border-t px-2.5 py-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowEmojiPicker((prev) => !prev)}
                    title="Insertar emoji"
                    aria-label="Insertar emoji"
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground",
                      showEmojiPicker && "bg-secondary text-primary",
                    )}
                  >
                    <Smile className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Adjuntar archivo (PDF, DOCX, ZIP, RAR · máx. 10 MB)"
                    aria-label="Adjuntar archivo"
                    className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  >
                    <Paperclip className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Adjuntar imagen (PNG, JPG, WEBP · máx. 10 MB)"
                    aria-label="Adjuntar imagen"
                    className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  >
                    <ImageIcon className="h-4 w-4" />
                  </button>
                </div>

                <Button
                  type="submit"
                  size="sm"
                  disabled={!canSend}
                  className="h-7 rounded-full px-3.5 font-semibold text-xs"
                >
                  {sendMessage.isPending ? (
                    <>
                      <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                      Enviando
                    </>
                  ) : (
                    "Enviar"
                  )}
                </Button>
              </div>

              {sendError && (
                <p className="flex items-center gap-1.5 px-3 pb-2 text-destructive text-xs">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {sendError}
                </p>
              )}
            </form>
          )}
        </>
      )}
    </div>
  );
}
