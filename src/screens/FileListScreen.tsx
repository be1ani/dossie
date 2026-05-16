import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ChevronRight, FileText, LogOut } from 'react-native-feather';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { DriveFile, downloadToCache, listPDFs } from '../services/DriveService';
import { loadIndex, reloadIndex, processNewFile, loadThumbnailForItem } from '../services/MetadataService';
import { FileListItem } from '../types/metadata';

type Props = NativeStackScreenProps<RootStackParamList, 'FileList'>;

const log = (...args: any[]) => console.log('[FileListScreen]', ...args);

const THUMB_W = 44;
const THUMB_H = 60;

export default function FileListScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<FileListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);

  const fetchFiles = useCallback(async (isRefresh = false) => {
    try {
      setError(null);
      if (!isRefresh) setLoading(true);

      log('Fetching Drive file list and metadata index in parallel...');
      const [driveFiles, index] = await Promise.all([
        listPDFs(),
        isRefresh ? reloadIndex() : loadIndex(),
      ]);
      log('Drive files:', driveFiles.length, '| Index entries:', Object.keys(index).length);

      // Build initial list — new files get isProcessing: true
      const initialItems: FileListItem[] = driveFiles.map(f => ({
        driveFile: f,
        metadata: index[f.name] ?? null,
        thumbnailUri: null,
        isProcessing: !index[f.name],
      }));
      setItems(initialItems);
      if (!isRefresh) setLoading(false);
      else setRefreshing(false);

      // ── Phase 1: load thumbnails for already-indexed files ───────────────
      const indexed = initialItems.filter(i => i.metadata !== null);
      log('Loading thumbnails for', indexed.length, 'indexed file(s)...');
      for (const item of indexed) {
        const entry = index[item.driveFile.name];
        if (!entry) continue;
        try {
          const uri = await loadThumbnailForItem(entry);
          if (uri) {
            setItems(prev =>
              prev.map(i => (i.driveFile.id === item.driveFile.id ? { ...i, thumbnailUri: uri } : i)),
            );
          }
        } catch (e) {
          log('Failed to load thumbnail for:', item.driveFile.name, e);
        }
      }

      // ── Phase 2: process new files (download → CRC32 → thumbnail → Drive) ─
      const newFiles = initialItems.filter(i => i.isProcessing);
      if (newFiles.length > 0) {
        log('New file(s) to process:', newFiles.map(i => i.driveFile.name));
      }
      for (const item of newFiles) {
        try {
          log('Downloading PDF for processing:', item.driveFile.name);
          const localPath = await downloadToCache(item.driveFile);
          const { metadata, thumbnailUri } = await processNewFile(item.driveFile, localPath);
          log('Finished processing:', item.driveFile.name);
          setItems(prev =>
            prev.map(i =>
              i.driveFile.id === item.driveFile.id
                ? { ...i, metadata, thumbnailUri, isProcessing: false }
                : i,
            ),
          );
        } catch (e: any) {
          log('Processing failed for:', item.driveFile.name, e);
          setItems(prev =>
            prev.map(i =>
              i.driveFile.id === item.driveFile.id ? { ...i, isProcessing: false } : i,
            ),
          );
        }
      }

      log('fetchFiles complete');
    } catch (err: any) {
      log('fetchFiles error:', err);
      setError(err.message ?? 'Failed to load files');
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchFiles();
  }, [fetchFiles]);

  const handleOpen = async (file: DriveFile) => {
    setDownloading(file.id);
    try {
      log('Opening file:', file.name);
      const localPath = await downloadToCache(file);
      navigation.navigate('PDFViewer', { fileId: file.id, fileName: file.name, localPath });
    } catch (err: any) {
      log('Open failed for:', file.name, err);
      setError(err.message ?? 'Failed to download file');
    } finally {
      setDownloading(null);
    }
  };

  const handleSignOut = async () => {
    log('Signing out...');
    await GoogleSignin.signOut();
    navigation.replace('SignIn');
  };

  const formatSize = (size?: string) => {
    if (!size) return '';
    const bytes = parseInt(size, 10);
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDate = (iso?: string) => {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString();
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
        <Text style={styles.title}>DossiePDF</Text>
        <TouchableOpacity onPress={handleSignOut}>
          <LogOut color="#A0AEC0" size={20} />
        </TouchableOpacity>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#4A90E2" />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyTitle}>No PDFs yet</Text>
          <Text style={styles.emptyBody}>
            Add PDF files to the DossiePDF folder in your Google Drive.
          </Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => item.driveFile.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchFiles(true);
              }}
            />
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.fileRow}
              onPress={() => handleOpen(item.driveFile)}
              disabled={!!downloading}>
              {/* Thumbnail */}
              <View style={styles.thumb}>
                {item.thumbnailUri ? (
                  <Image
                    source={{ uri: item.thumbnailUri }}
                    style={styles.thumbImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.thumbPlaceholder}>
                    {item.isProcessing ? (
                      <ActivityIndicator size="small" color="#4A90E2" />
                    ) : (
                      <FileText color="#A0AEC0" size={20} />
                    )}
                  </View>
                )}
              </View>

              {/* File info */}
              <View style={styles.fileInfo}>
                <View style={styles.nameRow}>
                  <Text style={styles.fileName} numberOfLines={1}>
                    {item.driveFile.name}
                  </Text>
                  {item.isProcessing && (
                    <ActivityIndicator size="small" color="#4A90E2" style={styles.spinner} />
                  )}
                </View>
                <Text style={styles.fileMeta}>
                  {formatSize(item.driveFile.size)} · {formatDate(item.driveFile.modifiedTime)}
                </Text>
              </View>

              {/* Action indicator */}
              {downloading === item.driveFile.id ? (
                <ActivityIndicator size="small" color="#4A90E2" />
              ) : (
                <ChevronRight color="#CBD5E0" size={20} />
              )}
            </TouchableOpacity>
          )}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F2' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: '#1A1A2E',
  },
  title: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  signOut: { color: '#A0AEC0', fontSize: 14 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#2D3748', marginBottom: 8 },
  emptyBody: { fontSize: 14, color: '#718096', textAlign: 'center' },
  errorBanner: { backgroundColor: '#FED7D7', padding: 12, paddingHorizontal: 16 },
  errorText: { color: '#C53030', fontSize: 14 },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  thumb: {
    width: THUMB_W,
    height: THUMB_H,
    marginRight: 12,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: '#EDF2F7',
  },
  thumbImage: { width: THUMB_W, height: THUMB_H },
  thumbPlaceholder: {
    width: THUMB_W,
    height: THUMB_H,
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumbLabel: { fontSize: 9, color: '#A0AEC0', fontWeight: '600' },
  fileInfo: { flex: 1, marginRight: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  fileName: { fontSize: 15, fontWeight: '500', color: '#2D3748', flex: 1 },
  spinner: { marginLeft: 6 },
  fileMeta: { fontSize: 12, color: '#A0AEC0', marginTop: 2 },
  arrow: { fontSize: 22, color: '#CBD5E0' },
  separator: { height: 1, backgroundColor: '#E2E8F0', marginLeft: 16 },
});
