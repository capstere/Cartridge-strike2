// Device-only, versioned binary archive. GLBs stay binary and never enter a URL.
import {listPrivateCharacters, loadPrivateCharacter, restorePrivateCharacters,
  MAX_CHARACTER_BYTES, MAX_SAVED_CHARACTERS, PRIVATE_CHARACTER_SCHEMA, validCharacterId} from '../src/fps/private-character-store.mjs';

const magic = 'CS3SAVE1';
const headerBytes = 12;
const maxManifest = 16 * 1024 * 1024;
const preference = 'cartridge-selected-character';
const allowed = new Set(['cartridge-settings','cartridge-level-preview','cartridge-arsenal-v1',
  'cartridge-operator-outfit','cs-lobby-music',preference]);
const jsonKeys = new Set(['cartridge-settings','cartridge-level-preview','cartridge-arsenal-v1']);
const invalid = () => new Error('Choose a Cartridge-Strike local save file.');
function checkSettings(entries) {
  if (!entries || typeof entries !== 'object' || Array.isArray(entries)) throw invalid();
  for (const [key,value] of Object.entries(entries)) {
    if (!allowed.has(key) || typeof value !== 'string') throw invalid();
    if (jsonKeys.has(key)) {
      let object;
      try { object = JSON.parse(value, (name,item) => {
        if (['__proto__','constructor','prototype'].includes(name)) throw invalid();
        return item;
      }); } catch { throw invalid(); }
      if (!object || typeof object !== 'object' || Array.isArray(object)) throw invalid();
    } else if (key === preference && value !== '' && !validCharacterId(value)) throw invalid();
    else if (value.length > 128) throw invalid();
  }
}
export async function exportLocalSaves(storage = localStorage) {
  const settings = {};
  for (const key of allowed) {
    const value = storage.getItem(key);
    if (value !== null) settings[key] = value;
  }
  checkSettings(settings);
  const characters = [], payload = [];
  for (const item of await listPrivateCharacters()) {
    const row = await loadPrivateCharacter(item.id);
    const {id,name,created,updated,projectId,sourceHash,sha256,schema,bytes} = row;
    characters.push({id,name,created,updated,projectId:projectId ?? null,sourceHash,sha256,schema,length:bytes.byteLength});
    payload.push(new Blob([bytes]));
  }
  const meta = new TextEncoder().encode(JSON.stringify({version:1,settings,characters}));
  if (meta.length > maxManifest) throw new Error('The saved settings exceed the file limit.');
  const header = new Uint8Array(headerBytes);
  header.set(new TextEncoder().encode(magic));
  new DataView(header.buffer).setUint32(8,meta.length,true);
  return new Blob([header,meta,...payload],{type:'application/octet-stream'});
}
export async function importLocalSaves(file, {useIncoming = false, storage = localStorage} = {}) {
  if (!(file instanceof Blob) || file.size < headerBytes || file.size > headerBytes+maxManifest+MAX_CHARACTER_BYTES*MAX_SAVED_CHARACTERS) throw invalid();
  const header = await file.slice(0,headerBytes).arrayBuffer();
  const metaSize = new DataView(header).getUint32(8,true);
  if (new TextDecoder().decode(header.slice(0,8)) !== magic || metaSize > maxManifest || metaSize+headerBytes > file.size) throw invalid();
  let manifest;
  try { manifest = JSON.parse(await file.slice(headerBytes,headerBytes+metaSize).text()); } catch { throw invalid(); }
  if (manifest?.version !== 1 || !Array.isArray(manifest.characters) || manifest.characters.length > MAX_SAVED_CHARACTERS) throw invalid();
  checkSettings(manifest.settings);
  let offset = headerBytes+metaSize;
  const rows = [];
  for (const item of manifest.characters) {
    if (!item || item.schema !== PRIVATE_CHARACTER_SCHEMA || !Number.isSafeInteger(item.length) ||
        item.length < 28 || item.length > MAX_CHARACTER_BYTES || offset+item.length > file.size ||
        typeof item.name !== 'string' || item.name.length > 80 ||
        !Number.isSafeInteger(item.created) || !Number.isSafeInteger(item.updated)) throw invalid();
    const bytes = await file.slice(offset,offset+item.length).arrayBuffer();
    rows.push({...item,bytes});
    offset += item.length;
  }
  if (offset !== file.size) throw invalid();
  const restored = await restorePrivateCharacters(rows);
  const changes = [];
  try {
    for (const [key,original] of Object.entries(manifest.settings)) {
      const before = storage.getItem(key);
      if (before !== null && !useIncoming) continue;
      const value = key === preference ? (restored.get(original) ?? original) : original;
      if (before === value) continue;
      storage.setItem(key,value);
      changes.push({key,before});
    }
  } catch {
    for (const {key,before} of changes.reverse()) {
      if (before === null) storage.removeItem(key); else storage.setItem(key,before);
    }
    throw new Error('Could not store these settings. Your characters were imported; free device storage and try the file again.');
  }
  return {characters:restored.size, settings:changes.length};
}
