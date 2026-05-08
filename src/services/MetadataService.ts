import { Platform } from 'react-native';
import RNBlobUtil from 'react-native-blob-util';
import CRC32 from 'crc-32';
import PDFThumbnail from 'react-native-pdf-thumbnail';
import {
  DriveFile,
  ensureMetadataRootFolder,
  createFolder,
  uploadJson,
  updateJson,
  uploadBinary,
  downloadText,
  downloadFile,
  findFileInFolder,
} from './DriveService';
import { DocumentMetadata, IndexEntry, MetadataIndex } from '../types/metadata';

// ─── Constants ────────────────────────────────────────────────────────────────

const THUMB_DIR = `${RNBlobUtil.fs.dirs.DocumentDir}/_thumbnails`;
const INDEX_FILE = '_index.json';

const log = (...args: any[]) => console.log('[MetadataService]', ...args);

// ─── In-memory cache ──────────────────────────────────────────────────────────

let _indexFileId: string | null = null;
let _index: MetadataIndex | null = null;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function uuidv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export async function ensureThumbDir(): Promise<void> {
  const exists = await RNBlobUtil.fs.exists(THUMB_DIR);
  if (!exists) {
    log('Creating local thumbnail cache dir:', THUMB_DIR);
    await RNBlobUtil.fs.mkdir(THUMB_DIR);
  }
}

export async function computeCRC32(filePath: string): Promise<string> {
  log('Reading file for CRC32:', filePath);
  const base64 = await RNBlobUtil.fs.readFile(filePath, 'base64');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  // CRC32.buf expects number[], unsigned shift to get positive value
  const checksum = CRC32.buf(Array.from(bytes)) >>> 0;
  const hex = checksum.toString(16).padStart(8, '0');
  log('CRC32:', hex, 'for', filePath);
  return hex;
}

// ─── Index management ─────────────────────────────────────────────────────────

/**
 * Load the flat index file (_index.json inside _dossie_metadata).
 * The index avoids N Drive API calls on every app launch — one fetch loads
 * all metadata at once while individual UUID folders remain the canonical store.
 */
export async function loadIndex(): Promise<MetadataIndex> {
  if (_index) {
    log('Index already loaded (', Object.keys(_index).length, 'entries), returning cache');
    return _index;
  }

  const rootId = await ensureMetadataRootFolder();
  log('Loading metadata index from Drive...');

  const existing = await findFileInFolder(INDEX_FILE, rootId);

  if (!existing) {
    log('No index file found — creating empty _index.json');
    const empty: MetadataIndex = {};
    _indexFileId = await uploadJson(INDEX_FILE, empty, rootId);
    log('Created _index.json, ID:', _indexFileId);
    _index = empty;
    return _index;
  }

  _indexFileId = existing.id;
  log('Found _index.json, ID:', _indexFileId, '— downloading...');
  const raw = await downloadText(_indexFileId);
  _index = JSON.parse(raw) as MetadataIndex;
  log('Index loaded —', Object.keys(_index).length, 'document(s) in store');
  return _index;
}

export async function reloadIndex(): Promise<MetadataIndex> {
  log('Clearing index cache for reload...');
  _index = null;
  _indexFileId = null;
  return loadIndex();
}

async function saveIndex(): Promise<void> {
  if (!_index || !_indexFileId) return;
  log('Saving index (', Object.keys(_index).length, 'entries) to Drive...');
  await updateJson(_indexFileId, _index);
  log('Index saved');
}

// ─── Thumbnail access ─────────────────────────────────────────────────────────

export async function getCachedThumbnailUri(uuid: string): Promise<string | null> {
  const path = `${THUMB_DIR}/${uuid}.jpg`;
  const exists = await RNBlobUtil.fs.exists(path);
  if (exists) {
    log('Local thumbnail cache hit for UUID:', uuid);
    return `file://${path}`;
  }
  return null;
}

export async function loadThumbnailForItem(entry: IndexEntry): Promise<string | null> {
  const { ID: uuid, thumbnailFileId } = entry;

  // Prefer local cache
  const cached = await getCachedThumbnailUri(uuid);
  if (cached) return cached;

  if (!thumbnailFileId) {
    log('No thumbnailFileId stored for UUID:', uuid, '— skipping download');
    return null;
  }

  log('Downloading thumbnail from Drive for UUID:', uuid, 'fileId:', thumbnailFileId);
  await ensureThumbDir();
  const localPath = `${THUMB_DIR}/${uuid}.jpg`;
  await downloadFile(thumbnailFileId, localPath);
  log('Thumbnail downloaded to:', localPath);
  return `file://${localPath}`;
}

// ─── New-file processing ──────────────────────────────────────────────────────

export async function processNewFile(
  file: DriveFile,
  localPath: string,
): Promise<{ metadata: DocumentMetadata; thumbnailUri: string | null }> {
  log('── processNewFile START:', file.name, '──');

  await ensureThumbDir();

  const uuid = uuidv4();
  log('Assigned UUID:', uuid);

  // 1. CRC32 checksum
  const digest = await computeCRC32(localPath);

  // 2. Create UUID folder inside _dossie_metadata/<uuid>/
  const rootId = await ensureMetadataRootFolder();
  log('Creating UUID folder in _dossie_metadata...');
  const uuidFolderId = await createFolder(uuid, rootId);

  // 3. Build metadata object
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
  const metadata: DocumentMetadata = {
    ID: uuid,
    'Document Name': file.name,
    Type: ext,
    Path: `DossiePDF/${file.name}`,
    Size: file.size ? parseInt(file.size, 10) : 0,
    Update_date: file.modifiedTime ?? new Date().toISOString(),
    Digest: digest,
  };
  log('Metadata:', JSON.stringify(metadata, null, 2));

  // 4. Upload metadata.json to _dossie_metadata/<uuid>/metadata.json
  await uploadJson('metadata.json', metadata, uuidFolderId);
  log('Uploaded metadata.json for:', file.name);

  // 5. Generate thumbnail (non-fatal — some PDFs may fail)
  let thumbnailUri: string | null = null;
  let thumbnailFileId: string | undefined;

  try {
    // react-native-pdf-thumbnail needs file:// on iOS
    const pdfPath = Platform.OS === 'ios' ? `file://${localPath}` : localPath;
    log('Generating thumbnail from:', pdfPath, '(page 0)');
    const result = await PDFThumbnail.generate(pdfPath, 0);
    log('Thumbnail generated:', result.uri, result.width + 'x' + result.height);

    const srcPath = result.uri.startsWith('file://') ? result.uri.slice(7) : result.uri;
    const destPath = `${THUMB_DIR}/${uuid}.jpg`;
    await RNBlobUtil.fs.cp(srcPath, destPath);
    thumbnailUri = `file://${destPath}`;
    log('Thumbnail cached locally at:', destPath);

    // Upload to _dossie_metadata/<uuid>/thumbnail.jpg
    thumbnailFileId = await uploadBinary('thumbnail.jpg', destPath, 'image/jpeg', uuidFolderId);
    log('Uploaded thumbnail.jpg to Drive, ID:', thumbnailFileId);
  } catch (e) {
    log('Thumbnail generation/upload failed (non-fatal):', e);
  }

  // 6. Update the flat index
  const index = await loadIndex();
  index[file.name] = { ...metadata, thumbnailFileId, metadataFolderId: uuidFolderId };
  await saveIndex();

  log('── processNewFile END:', file.name, '──');
  return { metadata, thumbnailUri };
}
