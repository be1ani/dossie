declare module 'react-native-pdf-thumbnail' {
  interface ThumbnailResult {
    uri: string;
    width: number;
    height: number;
  }

  const PDFThumbnail: {
    generate(filePath: string, page: number, quality?: number): Promise<ThumbnailResult>;
  };

  export default PDFThumbnail;
}
