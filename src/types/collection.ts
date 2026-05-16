export interface Collection {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: string;
  documentIds: string[];
  childCollectionIds: string[];
}

export type CollectionsIndex = Record<string, Collection>;
