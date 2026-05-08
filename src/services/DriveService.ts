import RNBlobUtil from 'react-native-blob-util';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_NAME = 'DossiePDF';
const METADATA_FOLDER_NAME = '_dossie_metadata';

const log = (...args: any[]) => console.log('[DriveService]', ...args);

export interface DriveFile {
  id: string;
  name: string;
  size?: string;
  modifiedTime?: string;
}

let _pendingToken: Promise<string> | null = null;

async function getAccessToken(): Promise<string> {
  if (_pendingToken) return _pendingToken;
  _pendingToken = GoogleSignin.getTokens()
    .then(({ accessToken }) => accessToken)
    .finally(() => { _pendingToken = null; });
  return _pendingToken;
}

async function driveGet(path: string): Promise<any> {
  const token = await getAccessToken();
  log('GET', path);
  const res = await fetch(`${DRIVE_API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Drive API ${res.status}: ${body}`);
  }
  return res.json();
}

// ─── Folder caches ────────────────────────────────────────────────────────────

let _dossieFolderId: string | null = null;
let _metadataRootId: string | null = null;

export async function ensureDossieFolder(): Promise<string> {
  if (_dossieFolderId) return _dossieFolderId;

  log('Looking up DossiePDF folder...');
  const q = `name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const data = await driveGet(`/files?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1`);

  if (data.files.length > 0) {
    _dossieFolderId = data.files[0].id;
    log('Found DossiePDF folder:', _dossieFolderId);
    return _dossieFolderId!;
  }

  log('DossiePDF folder not found, creating...');
  const token = await getAccessToken();
  const res = await fetch(`${DRIVE_API}/files?fields=id`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }),
  });
  if (!res.ok) throw new Error(`Create DossiePDF folder failed: ${res.status}`);
  const folder = await res.json();
  _dossieFolderId = folder.id;
  log('Created DossiePDF folder:', _dossieFolderId);
  return _dossieFolderId!;
}

export async function ensureMetadataRootFolder(): Promise<string> {
  if (_metadataRootId) return _metadataRootId;

  const dossieFolderId = await ensureDossieFolder();
  log('Looking up _dossie_metadata folder...');

  const q = `name='${METADATA_FOLDER_NAME}' and '${dossieFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const data = await driveGet(`/files?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1`);

  if (data.files.length > 0) {
    _metadataRootId = data.files[0].id;
    log('Found _dossie_metadata folder:', _metadataRootId);
    return _metadataRootId!;
  }

  log('_dossie_metadata folder not found, creating...');
  _metadataRootId = await createFolder(METADATA_FOLDER_NAME, dossieFolderId);
  log('Created _dossie_metadata folder:', _metadataRootId);
  return _metadataRootId!;
}

// ─── Core CRUD ────────────────────────────────────────────────────────────────

export async function listPDFs(): Promise<DriveFile[]> {
  log('Listing PDFs in DossiePDF folder...');
  const folderId = await ensureDossieFolder();
  const q = `'${folderId}' in parents and mimeType='application/pdf' and trashed=false`;
  const data = await driveGet(
    `/files?q=${encodeURIComponent(q)}&fields=files(id,name,size,modifiedTime)&orderBy=modifiedTime%20desc`,
  );
  log('Found', data.files.length, 'PDF(s)');
  return data.files;
}

export async function downloadToCache(file: DriveFile): Promise<string> {
  const destPath = `${RNBlobUtil.fs.dirs.CacheDir}/${file.id}.pdf`;
  const exists = await RNBlobUtil.fs.exists(destPath);
  if (exists) {
    log('Cache hit for PDF:', file.name, '->', destPath);
    return destPath;
  }
  log('Downloading PDF:', file.name, '->', destPath);
  const token = await getAccessToken();
  const res = await RNBlobUtil.config({ path: destPath }).fetch(
    'GET',
    `${DRIVE_API}/files/${file.id}?alt=media`,
    { Authorization: `Bearer ${token}` },
  );
  log('Downloaded PDF:', file.name);
  return res.path();
}

export async function createFolder(name: string, parentId: string): Promise<string> {
  log('Creating folder:', name, 'inside parent:', parentId);
  const token = await getAccessToken();
  const res = await fetch(`${DRIVE_API}/files?fields=id`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      mimeType: 'application/vnd.google-apps.folder',
      parents: [parentId],
    }),
  });
  if (!res.ok) throw new Error(`Create folder "${name}" failed: ${res.status}`);
  const folder = await res.json();
  log('Created folder:', name, 'ID:', folder.id);
  return folder.id;
}

export async function uploadJson(
  name: string,
  content: object,
  parentId: string,
): Promise<string> {
  log('Uploading JSON file:', name, 'to parent:', parentId);
  const token = await getAccessToken();
  const boundary = `dossie_${Date.now()}`;
  const metaPart = JSON.stringify({ name, parents: [parentId], mimeType: 'application/json' });
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metaPart}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${JSON.stringify(content)}\r\n` +
    `--${boundary}--`;

  const res = await fetch(`${UPLOAD_API}/files?uploadType=multipart&fields=id`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary="${boundary}"`,
    },
    body,
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Upload JSON "${name}" failed ${res.status}: ${err}`);
  }
  const file = await res.json();
  log('Uploaded JSON:', name, 'ID:', file.id);
  return file.id;
}

export async function updateJson(fileId: string, content: object): Promise<void> {
  log('Updating JSON file ID:', fileId);
  const token = await getAccessToken();
  const res = await fetch(`${UPLOAD_API}/files/${fileId}?uploadType=media`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(content),
  });
  if (!res.ok) throw new Error(`Update JSON ${fileId} failed: ${res.status}`);
  log('Updated JSON file:', fileId);
}

export async function uploadBinary(
  name: string,
  localPath: string,
  mimeType: string,
  parentId: string,
): Promise<string> {
  log('Uploading binary:', name, '(', mimeType, ') to parent:', parentId);
  const token = await getAccessToken();

  // Step 1 — create file stub with metadata
  const createRes = await fetch(`${DRIVE_API}/files?fields=id`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, parents: [parentId], mimeType }),
  });
  if (!createRes.ok) throw new Error(`Create binary stub "${name}" failed: ${createRes.status}`);
  const { id: fileId } = await createRes.json();
  log('Created binary stub, ID:', fileId, '— uploading content...');

  // Step 2 — stream file content
  const uploadRes = await RNBlobUtil.fetch(
    'PATCH',
    `${UPLOAD_API}/files/${fileId}?uploadType=media`,
    { Authorization: `Bearer ${token}`, 'Content-Type': mimeType },
    RNBlobUtil.wrap(localPath),
  );
  if (uploadRes.info().status >= 400) {
    throw new Error(`Upload binary content "${name}" failed: ${uploadRes.info().status}`);
  }
  log('Uploaded binary:', name, 'ID:', fileId);
  return fileId;
}

export async function downloadText(fileId: string): Promise<string> {
  log('Downloading text content of file:', fileId);
  const token = await getAccessToken();
  const res = await fetch(`${DRIVE_API}/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Download text ${fileId} failed: ${res.status}`);
  const text = await res.text();
  log('Downloaded', text.length, 'chars from file:', fileId);
  return text;
}

export async function downloadFile(fileId: string, destPath: string): Promise<string> {
  log('Downloading binary file:', fileId, '->', destPath);
  const token = await getAccessToken();
  const res = await RNBlobUtil.config({ path: destPath }).fetch(
    'GET',
    `${DRIVE_API}/files/${fileId}?alt=media`,
    { Authorization: `Bearer ${token}` },
  );
  log('Downloaded file to:', destPath);
  return res.path();
}

export async function findFileInFolder(
  name: string,
  parentId: string,
): Promise<{ id: string } | null> {
  log('Finding file:', name, 'in folder:', parentId);
  const q = `name='${name}' and '${parentId}' in parents and trashed=false`;
  const data = await driveGet(`/files?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1`);
  const found = data.files.length > 0 ? data.files[0] : null;
  log(found ? `Found "${name}": ${found.id}` : `"${name}" not found in folder ${parentId}`);
  return found;
}
