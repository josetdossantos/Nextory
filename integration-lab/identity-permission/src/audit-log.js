const SECRET_KEYS = /password|secret|token|authorization|api[-_]?key|credential/i;

function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key,
      SECRET_KEYS.test(key) ? "[REDACTED]" : redact(item)
    ]));
  }
  return value;
}

export class AuditLog {
  #events = [];
  #clock;

  constructor({ clock = () => Date.now() } = {}) {
    this.#clock = clock;
  }

  record(event) {
    const safeEvent = Object.freeze(redact({
      timestamp: this.#clock(),
      ...event
    }));
    this.#events.push(safeEvent);
    return safeEvent;
  }

  list() {
    return this.#events.map(event => structuredClone(event));
  }
}
