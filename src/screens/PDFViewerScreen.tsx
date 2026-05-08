import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Pdf from 'react-native-pdf';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'PDFViewer'>;

export default function PDFViewerScreen({ route, navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { fileName, localPath } = route.params;
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [error, setError] = useState<string | null>(null);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.fileName} numberOfLines={1}>
          {fileName}
        </Text>
        {totalPages > 0 && (
          <Text style={styles.pageIndicator}>
            {page}/{totalPages}
          </Text>
        )}
      </View>

      {error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => setError(null)}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <Pdf
          source={{ uri: `file://${localPath}` }}
          style={styles.pdf}
          trustAllCerts={false}
          onLoadComplete={n => setTotalPages(n)}
          onPageChanged={p => setPage(p)}
          onError={err => setError(String(err))}
          renderActivityIndicator={() => (
            <ActivityIndicator size="large" color="#4A90E2" />
          )}
          enablePaging
          horizontal={false}
          spacing={8}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F2' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#1A1A2E',
  },
  backButton: { marginRight: 12 },
  backText: { color: '#4A90E2', fontSize: 20 },
  fileName: { flex: 1, color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  pageIndicator: { color: '#A0AEC0', fontSize: 13, marginLeft: 8 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  errorText: { color: '#E53E3E', fontSize: 14, textAlign: 'center', marginBottom: 16 },
  retryButton: {
    backgroundColor: '#4A90E2',
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryText: { color: '#FFFFFF', fontWeight: '600' },
  pdf: { flex: 1 },
});
