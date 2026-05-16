export interface DocumentMetadata {
  ID: string;
  'Document Name': string;
  Type: string;
  Path: string;
  Size: number;
  Update_date: string;
  Digest: string;
}

export interface IndexEntry extends DocumentMetadata {
  thumbnailFileId?: string;
  metadataFolderId?: string;
  driveFileId?: string;
  collectionId?: string | null;
}

export type MetadataIndex = Record<string, IndexEntry>;

export interface FileListItem {
  driveFile: {
    id: string;
    name: string;
    size?: string;
    modifiedTime?: string;
  };
  metadata: DocumentMetadata | null;
  thumbnailUri: string | null;
  isProcessing: boolean;
}
