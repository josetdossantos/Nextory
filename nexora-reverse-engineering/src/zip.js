import { inflateRawSync } from "node:zlib";

const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;
const MAX_ENTRIES = 4096;
const MAX_MANIFEST_BYTES = 16 * 1024 * 1024;

function crc32(buf) {
  let crc = 0xffffffff;
  for (const byte of buf) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function findEocd(buffer) {
  const min = Math.max(0, buffer.length - 22 - 0xffff);
  for (let i = buffer.length - 22; i >= min; i--) {
    if (buffer.readUInt32LE(i) === EOCD) return i;
  }
  throw new Error("APK inválido: diretório ZIP central não encontrado.");
}

export function readZipEntry(buffer, wantedName) {
  if (!Buffer.isBuffer(buffer)) throw new TypeError("APK deve ser fornecido como Buffer.");
  const eocd = findEocd(buffer);
  const disk = buffer.readUInt16LE(eocd + 4);
  const centralDisk = buffer.readUInt16LE(eocd + 6);
  const diskEntries = buffer.readUInt16LE(eocd + 8);
  const totalEntries = buffer.readUInt16LE(eocd + 10);
  const centralSize = buffer.readUInt32LE(eocd + 12);
  const centralOffset = buffer.readUInt32LE(eocd + 16);
  if (disk || centralDisk || diskEntries !== totalEntries) throw new Error("APK ZIP multidisco não é suportado.");
  if (totalEntries > MAX_ENTRIES) throw new Error("APK excede o limite de entradas ZIP.");
  if (centralOffset + centralSize > eocd || centralOffset > buffer.length) throw new Error("Diretório ZIP fora dos limites.");

  let cursor = centralOffset;
  for (let i = 0; i < totalEntries; i++) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== CENTRAL) throw new Error("Entrada central ZIP malformada.");
    const flags = buffer.readUInt16LE(cursor + 8);
    const method = buffer.readUInt16LE(cursor + 10);
    const expectedCrc = buffer.readUInt32LE(cursor + 16);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const end = cursor + 46 + nameLen + extraLen + commentLen;
    if (end > buffer.length) throw new Error("Metadados ZIP truncados.");
    const name = buffer.toString("utf8", cursor + 46, cursor + 46 + nameLen);
    cursor = end;
    if (name !== wantedName) continue;
    if (flags & 1) throw new Error("Entrada AndroidManifest.xml criptografada não é suportada.");
    if (method !== 0 && method !== 8) throw new Error("Método de compressão ZIP não suportado.");
    if (uncompressedSize > MAX_MANIFEST_BYTES || compressedSize > MAX_MANIFEST_BYTES) throw new Error("AndroidManifest.xml excede o limite de tamanho.");
    if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== LOCAL) throw new Error("Cabeçalho local ZIP inválido.");
    const localNameLen = buffer.readUInt16LE(localOffset + 26);
    const localExtraLen = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buffer.length) throw new Error("Dados ZIP truncados.");
    const compressed = buffer.subarray(dataStart, dataEnd);
    let data;
    try {
      data = method === 0 ? Buffer.from(compressed) : inflateRawSync(compressed, { maxOutputLength: MAX_MANIFEST_BYTES });
    } catch {
      throw new Error("Falha ao descompactar AndroidManifest.xml.");
    }
    if (data.length !== uncompressedSize || crc32(data) !== expectedCrc) throw new Error("Integridade de AndroidManifest.xml inválida (tamanho/CRC).");
    return data;
  }
  throw new Error("APK não contém AndroidManifest.xml.");
}
