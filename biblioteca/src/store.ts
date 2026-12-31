import type { LibraryState } from './types'

const KEY = 'biblioteca:v1'

const seed: LibraryState = {
  folders: [
    { id: 'f-inspiracao', parentId: null, name: 'Inspiração', color: '#8b5cf6', icon: '✦', position: 0, createdAt: Date.now() },
    { id: 'f-estudos', parentId: null, name: 'Estudos', color: '#3b82f6', icon: '▤', position: 1, createdAt: Date.now() },
    { id: 'f-links', parentId: null, name: 'Links úteis', color: '#10b981', icon: '↗', position: 2, createdAt: Date.now() },
  ],
  items: [
    {
      id: 'i-boas-vindas', folderId: null, kind: 'note', title: 'Bem-vindo à sua biblioteca',
      description: '', body: 'Arraste imagens e arquivos para cá, cole com Ctrl+V, crie pastas na lateral e arraste itens para dentro delas. Ctrl+K busca em tudo.',
      tags: ['comece-aqui'], position: 0, createdAt: Date.now(),
    },
  ],
  locks: [],
}

/**
 * Camada de dados desacoplada. Hoje persiste no navegador; para ligar o
 * Supabase, troque load/save por chamadas ao client (Auth + tabelas de
 * supabase/schema.sql + Storage), mantendo a mesma interface.
 */
export function loadState(): LibraryState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as LibraryState
  } catch { /* estado corrompido: volta ao seed */ }
  return seed
}

export function saveState(state: LibraryState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    alert('Armazenamento local cheio. Arquivos grandes precisam do Supabase Storage (schema pronto em supabase/schema.sql).')
  }
}
