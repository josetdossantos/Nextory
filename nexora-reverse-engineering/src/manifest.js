const COMPONENT_TAGS = new Set(["activity", "activity-alias", "service", "receiver", "provider", "instrumentation"]);

function decodeTyped(type, data, strings, raw) {
  if (raw !== 0xffffffff) return strings[raw] ?? null;
  if (type === 0x03) return strings[data] ?? null;
  if (type === 0x12) return data !== 0;
  if ([0x10, 0x11, 0x01, 0x02].includes(type)) return data >>> 0;
  return null;
}

function readLength8(buf, offset) {
  let first = buf[offset++];
  if (first & 0x80) return { length: ((first & 0x7f) << 8) | buf[offset++], offset };
  return { length: first, offset };
}
function readLength16(buf, offset) {
  let first = buf.readUInt16LE(offset); offset += 2;
  if (first & 0x8000) return { length: ((first & 0x7fff) << 16) | buf.readUInt16LE(offset), offset: offset + 2 };
  return { length: first, offset };
}

function parseStringPool(buf, start, size, headerSize) {
  const count = buf.readUInt32LE(start + 8);
  const flags = buf.readUInt32LE(start + 16);
  const stringsStart = buf.readUInt32LE(start + 20);
  if (count > 100000 || start + size > buf.length) throw new Error("String pool Android malformado.");
  const utf8 = (flags & 0x100) !== 0;
  const strings = [];
  for (let i = 0; i < count; i++) {
    const rel = buf.readUInt32LE(start + headerSize + i * 4);
    let p = start + stringsStart + rel;
    if (p >= start + size) throw new Error("Offset de string inválido.");
    if (utf8) {
      p = readLength8(buf, p).offset;
      const bytes = readLength8(buf, p); p = bytes.offset;
      strings.push(buf.toString("utf8", p, p + bytes.length));
    } else {
      const len = readLength16(buf, p);
      p = len.offset;
      strings.push(buf.toString("utf16le", p, p + len.length * 2));
    }
  }
  return strings;
}

function parseBinaryXml(buf) {
  if (buf.length < 8 || buf.readUInt16LE(0) !== 0x0003) throw new Error("AndroidManifest.xml não é XML binário Android válido.");
  const total = buf.readUInt32LE(4);
  if (total > buf.length || total < 8) throw new Error("Tamanho do XML binário inválido.");
  let strings = [];
  const events = [];
  let offset = 8;
  while (offset + 8 <= total) {
    const type = buf.readUInt16LE(offset);
    const headerSize = buf.readUInt16LE(offset + 2);
    const size = buf.readUInt32LE(offset + 4);
    if (size < headerSize || offset + size > total) throw new Error("Chunk XML binário inválido.");
    if (type === 0x0001) strings = parseStringPool(buf, offset, size, headerSize);
    if (type === 0x0102) {
      if (size < 36 || !strings.length) throw new Error("Elemento XML binário incompleto.");
      const nameIndex = buf.readUInt32LE(offset + 20);
      const attrStart = buf.readUInt16LE(offset + 24);
      const attrSize = buf.readUInt16LE(offset + 26);
      const attrCount = buf.readUInt16LE(offset + 28);
      if (attrSize < 20 || attrCount > 4096) throw new Error("Atributos XML binários inválidos.");
      const name = strings[nameIndex];
      const attrs = {};
      let p = offset + 16 + attrStart;
      for (let i = 0; i < attrCount; i++, p += attrSize) {
        if (p + 20 > offset + size) throw new Error("Atributo XML fora do chunk.");
        const attrName = strings[buf.readUInt32LE(p + 4)];
        const raw = buf.readUInt32LE(p + 8);
        const valueSize = buf.readUInt16LE(p + 12);
        const valueType = buf.readUInt8(p + 15);
        const valueData = buf.readUInt32LE(p + 16);
        attrs[attrName] = decodeTyped(valueType, valueData, strings, raw);
        if (valueSize < 8) throw new Error("Valor tipado XML inválido.");
      }
      events.push({ kind: "start", name, attrs });
    } else if (type === 0x0103) {
      const nameIndex = buf.readUInt32LE(offset + 20);
      events.push({ kind: "end", name: strings[nameIndex] });
    }
    offset += size;
  }
  return events;
}

function parseTextXml(buf) {
  const xml = buf.toString("utf8").replace(/^\uFEFF/, "");
  const events = [];
  const token = /<\/?([A-Za-z0-9_.:-]+)\b([^>]*?)>/gs;
  for (const match of xml.matchAll(token)) {
    const full = match[0];
    const name = match[1].split(":").at(-1);
    if (full.startsWith("</")) { events.push({ kind: "end", name }); continue; }
    const attrs = {};
    const attrPattern = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    for (const a of match[2].matchAll(attrPattern)) attrs[a[1].split(":").at(-1)] = a[2] ?? a[3];
    events.push({ kind: "start", name, attrs });
    if (/\/\s*>$/.test(full)) events.push({ kind: "end", name });
  }
  if (!events.some(e => e.kind === "start" && e.name === "manifest")) throw new Error("Manifest XML textual inválido.");
  return events;
}

function normalizeComponentName(pkg, value) {
  if (typeof value !== "string" || !value) return value ?? null;
  if (value.startsWith(".")) return pkg + value;
  if (!value.includes(".")) return pkg + "." + value;
  return value;
}

export function parseManifest(buffer) {
  const first = buffer.find(b => ![0x09, 0x0a, 0x0d, 0x20].includes(b));
  const events = first === 0x3c ? parseTextXml(buffer) : parseBinaryXml(buffer);
  const root = events.find(e => e.kind === "start" && e.name === "manifest");
  if (!root) throw new Error("Elemento manifest ausente.");
  const pkg = root.attrs.package ?? null;
  const result = {
    packageName: pkg,
    versionCode: root.attrs.versionCode ?? null,
    versionCodeMajor: root.attrs.versionCodeMajor ?? null,
    versionName: root.attrs.versionName ?? null,
    compileSdkVersion: root.attrs.compileSdkVersion ?? null,
    usesSdk: { minSdkVersion: null, targetSdkVersion: null, maxSdkVersion: null },
    permissions: [],
    components: []
  };
  const stack = [];
  let activeComponent = null;
  for (const event of events) {
    if (event.kind === "end") {
      if (activeComponent && event.name === activeComponent._tag) activeComponent = null;
      stack.pop();
      continue;
    }
    const { name, attrs } = event;
    if (name === "uses-sdk") {
      for (const key of ["minSdkVersion", "targetSdkVersion", "maxSdkVersion"]) if (attrs[key] != null) result.usesSdk[key] = attrs[key];
    }
    if (name === "uses-permission" || name === "uses-permission-sdk-23" || name === "uses-permission-sdk-m") {
      if (attrs.name) result.permissions.push({ name: attrs.name, maxSdkVersion: attrs.maxSdkVersion ?? null, evidence: { element: name, attribute: "name" } });
    }
    if (COMPONENT_TAGS.has(name)) {
      const component = {
        type: name,
        name: normalizeComponentName(pkg, attrs.name),
        targetActivity: attrs.targetActivity ? normalizeComponentName(pkg, attrs.targetActivity) : null,
        exported: attrs.exported == null ? null : (attrs.exported === true || attrs.exported === "true"),
        permission: attrs.permission ?? null,
        process: attrs.process ?? null,
        authorities: attrs.authorities ?? null,
        intentFilters: false,
        evidence: { element: name, attributes: Object.keys(attrs).sort() }
      };
      result.components.push(component);
      if (["activity", "activity-alias", "service", "receiver", "provider"].includes(name)) activeComponent = { _tag: name, component };
    } else if (name === "intent-filter" && activeComponent) {
      activeComponent.component.intentFilters = true;
    }
    stack.push(name);
  }
  result.permissions.sort((a,b) => a.name.localeCompare(b.name));
  result.components.sort((a,b) => a.type.localeCompare(b.type) || String(a.name).localeCompare(String(b.name)));
  return result;
}
