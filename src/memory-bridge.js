const ROLES = new Set(["system", "developer", "user", "assistant", "tool"]);

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function textFromPart(part) {
  if (typeof part === "string") return part;
  if (!part || typeof part !== "object") return "";
  if (typeof part.text === "string") return part.text;
  if (typeof part.content === "string") return part.content;
  if (Array.isArray(part.parts)) return part.parts.map(textFromPart).filter(Boolean).join("\n");
  return "";
}

function messageText(message) {
  const content = message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content?.parts)) return content.parts.map(textFromPart).filter(Boolean).join("\n");
  if (Array.isArray(content)) return content.map(textFromPart).filter(Boolean).join("\n");
  if (typeof content?.text === "string") return content.text;
  return "";
}

function getConversationEntries(exportData) {
  if (Array.isArray(exportData)) return exportData;
  if (Array.isArray(exportData?.conversations)) return exportData.conversations;
  if (exportData && typeof exportData === "object" && exportData.mapping) return [exportData];
  throw new TypeError("Expected a ChatGPT export array, { conversations: [...] }, or one conversation object.");
}

function normalizeConversation(source) {
  if (!source || typeof source !== "object") throw new TypeError("Conversation entry must be an object.");
  const id = String(source.id ?? source.conversation_id ?? "").trim();
  if (!id) throw new TypeError("Conversation is missing its stable id.");
  const mapping = source.mapping && typeof source.mapping === "object" ? Object.values(source.mapping) : [];
  const rawMessages = mapping.length
    ? mapping.map((node) => node?.message).filter(Boolean)
    : asArray(source.messages);
  const messages = rawMessages.map((message, index) => {
    const roleValue = message?.author?.role ?? message?.role ?? "unknown";
    const role = ROLES.has(roleValue) ? roleValue : "unknown";
    return {
      id: String(message?.id ?? `${id}:message:${index}`),
      role,
      createdAt: message?.create_time ?? message?.created_at ?? null,
      text: messageText(message),
      contentType: message?.content?.content_type ?? null,
      hasMultimodalContent: Boolean(message?.content?.parts?.some((part) => part && typeof part === "object" && !("text" in part))),
    };
  });
  const validMessages = messages.filter((message) => message.text || message.hasMultimodalContent);
  return {
    id,
    title: String(source.title ?? "Untitled conversation"),
    createdAt: source.create_time ?? source.created_at ?? null,
    updatedAt: source.update_time ?? source.updated_at ?? null,
    messages: validMessages,
    messageCount: validMessages.length,
  };
}

/** Import a parsed ChatGPT export without mutating the caller's object. */
export function importChatGPTExport(exportData) {
  const entries = getConversationEntries(exportData);
  const conversations = entries.map(normalizeConversation);
  const seen = new Set();
  for (const conversation of conversations) {
    if (seen.has(conversation.id)) throw new TypeError(`Duplicate conversation id: ${conversation.id}`);
    seen.add(conversation.id);
  }
  return {
    schemaVersion: 1,
    source: "chatgpt-data-export",
    importedAt: new Date().toISOString(),
    conversationCount: conversations.length,
    messageCount: conversations.reduce((sum, item) => sum + item.messageCount, 0),
    conversations,
  };
}

function searchableText(conversation) {
  return [conversation.title, ...conversation.messages.map((message) => message.text)].join("\n").toLocaleLowerCase();
}

/** Search normalized records. Returns metadata and matching message excerpts, not full unrelated conversations. */
export function searchConversations(archive, query, options = {}) {
  if (!archive || !Array.isArray(archive.conversations)) throw new TypeError("Invalid NEXA Memory Bridge archive.");
  const needle = String(query ?? "").trim().toLocaleLowerCase();
  if (!needle) return [];
  const limit = Math.max(1, Math.min(Number(options.limit) || 20, 100));
  const from = options.from ? Date.parse(options.from) : null;
  const to = options.to ? Date.parse(options.to) : null;
  return archive.conversations.flatMap((conversation) => {
    const date = conversation.createdAt == null ? null : Number(conversation.createdAt) * (Number(conversation.createdAt) < 1e12 ? 1000 : 1);
    if (from !== null && (!Number.isFinite(date) || date < from)) return [];
    if (to !== null && (!Number.isFinite(date) || date > to)) return [];
    const matchingMessages = conversation.messages
      .filter((message) => message.text.toLocaleLowerCase().includes(needle))
      .map((message) => ({ id: message.id, role: message.role, createdAt: message.createdAt, excerpt: message.text.slice(0, 280) }));
    const titleMatch = conversation.title.toLocaleLowerCase().includes(needle);
    if (!titleMatch && matchingMessages.length === 0) return [];
    return [{
      conversationId: conversation.id,
      title: conversation.title,
      createdAt: conversation.createdAt,
      matchingMessages,
      titleMatch,
    }];
  }).slice(0, limit);
}

export function createCoverageReport(archive) {
  if (!archive || !Array.isArray(archive.conversations)) throw new TypeError("Invalid NEXA Memory Bridge archive.");
  const conversations = archive.conversations;
  const messageCount = conversations.reduce((sum, item) => sum + (item.messageCount ?? item.messages?.length ?? 0), 0);
  const multimodalMessages = conversations.reduce((sum, item) => sum + item.messages.filter((message) => message.hasMultimodalContent).length, 0);
  return {
    schemaVersion: archive.schemaVersion ?? 1,
    importedConversationCount: conversations.length,
    importedMessageCount: messageCount,
    conversationsMissingDates: conversations.filter((item) => item.createdAt == null).length,
    multimodalMessagesWithPreservedMetadata: multimodalMessages,
    sourceCompleteness: "not-verifiable-without-comparing-the-original-export",
  };
}
