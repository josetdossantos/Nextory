const SECRET_KEYS = /password|secret|token|authorization|api[-_]?key|credential|private[-_]?key|client[-_]?secret|access[-_]?key/i;
const SECRET_VALUE_PATTERNS = [
  /\bBearer\s+[A-Za-z0-9._~+\/-]+=*/gi,
  /\b(?:gh[pousr]_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{12,})\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /\b(password|passwd|token|api[_-]?key|client[_-]?secret)=([^\s&]+)/gi
];

function redactString(value) {
  let safe = value.slice(0, 4096);
  for (const pattern of SECRET_VALUE_PATTERNS) {
    safe = safe.replace(pattern, match => {
      if (/^(password|passwd|token|api[_-]?key|client[_-]?secret)=/i.test(match)) {
        return match.replace(/=.*/, "=[REDACTED]");
      }
      return "[REDACTED]";
    });
  }
  return safe;
}

function redact(value, seen = new WeakSet(), depth = 0) {
  if (typeof value === "string") return redactString(value);
  if (value === null || typeof value !== "object") return value;
  if (depth > 12) return "[MAX_DEPTH]";
  if (seen.has(value)) return "[CIRCULAR]";
  seen.add(value);

  if (Array.isArray(value)) {
    return value.slice(0, 100).map(item => redact(item, seen, depth + 1));
  }

  const entries = Object.entries(value).slice(0, 100).map(([key, item]) => [
    key,
    SECRET_KEYS.test(key) ? "[REDACTED]" : redact(item, seen, depth + 1)
  ]);
  return Object.fromEntries(entries);
}

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const item of Object.values(value)) deepFreeze(item);
  return value;
}

export class AuditLog {
  #events = [];
  #clock;
  #maxEvents;

  constructor({ clock = () => Date.now(), maxEvents = 10_000 } = {}) {
    if (typeof clock !== "function" || !Number.isInteger(maxEvents) || maxEvents < 1) {
      throw new TypeError("Invalid audit log configuration");
    }
    this.#clock = clock;
    this.#maxEvents = maxEvents;
  }

  record(event) {
    if (!event || typeof event !== "object" || Array.isArray(event)) {
      throw new TypeError("Audit event must be an object");
    }
    const safeEvent = deepFreeze(redact({
      ...event,
      timestamp: this.#clock()
    }));
    this.#events.push(safeEvent);
    if (this.#events.length > this.#maxEvents) this.#events.shift();
    return structuredClone(safeEvent);
  }

  list() {
    return this.#events.map(event => structuredClone(event));
  }
}
