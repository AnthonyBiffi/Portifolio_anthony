export type ItemKind = 'image' | 'link' | 'note' | 'file'

export interface Folder {
  id: string
  parentId: string | null
  name: string
  color: string
  icon: string
  position: number
  createdAt: number
}

export interface FolderLock {
  folderId: string
  pinHash: string
  pinSalt: string
}

export interface Item {
  id: string
  folderId: string | null
  kind: ItemKind
  title: string
  description: string
  url?: string
  body?: string
  mime?: string
  tags: string[]
  position: number
  createdAt: number
}

export interface LibraryState {
  folders: Folder[]
  items: Item[]
  locks: FolderLock[]
}
