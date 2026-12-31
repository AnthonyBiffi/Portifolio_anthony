import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Folder, Item, LibraryState } from './types'
import { loadState, saveState } from './store'
import { hashPin, randomSalt } from './crypto'

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
const COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#ef4444', '#06b6d4', '#78716c']
const ICONS = ['📁', '✦', '▤', '↗', '♥', '★', '◆', '●']
const LOCK_TIMEOUT_MS = 5 * 60 * 1000

type View = { type: 'all' } | { type: 'recent' } | { type: 'folder'; id: string }

export default function App() {
  const [state, setState] = useState<LibraryState>(loadState)
  const [view, setView] = useState<View>({ type: 'all' })
  const [layout, setLayout] = useState<'grid' | 'list'>('grid')
  const [dark, setDark] = useState(() => localStorage.getItem('biblioteca:theme') !== 'light')
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [unlocked, setUnlocked] = useState<Record<string, number>>({})
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [editingFolder, setEditingFolder] = useState<Folder | null>(null)
  const [sheetFolder, setSheetFolder] = useState<Folder | null>(null)
  const [sheetItem, setSheetItem] = useState<Item | null>(null)
  const [appLock, setAppLock] = useState<{ hash: string; salt: string } | null>(() => {
    try { return JSON.parse(localStorage.getItem('biblioteca:app-lock') ?? 'null') } catch { return null }
  })
  const [appUnlocked, setAppUnlocked] = useState(() => sessionStorage.getItem('biblioteca:unlocked') === '1')
  const [lockInput, setLockInput] = useState('')
  const [lockError, setLockError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const photoRef = useRef<HTMLInputElement>(null)
  const [noteId, setNoteId] = useState<string | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  useEffect(() => { saveState(state) }, [state])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('biblioteca:theme', dark ? 'dark' : 'light')
  }, [dark])

  const lockedIds = useMemo(() => new Set(state.locks.map((l) => l.folderId)), [state.locks])
  const isUnlocked = useCallback((folderId: string | null) => {
    if (!folderId || !lockedIds.has(folderId)) return true
    const at = unlocked[folderId]
    return !!at && Date.now() - at < LOCK_TIMEOUT_MS
  }, [lockedIds, unlocked])

  // Tranca de novo após inatividade
  useEffect(() => {
    const t = setInterval(() => {
      setUnlocked((u) => Object.fromEntries(Object.entries(u).filter(([, at]) => Date.now() - at < LOCK_TIMEOUT_MS)))
    }, 30000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen(true) }
      if (e.key === 'Escape') { setSearchOpen(false); setPreviewId(null) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const visibleItems = useMemo(() => {
    let items = state.items.filter((i) => isUnlocked(i.folderId))
    if (view.type === 'folder') items = items.filter((i) => i.folderId === view.id)
    if (view.type === 'recent') items = [...items].sort((a, b) => b.createdAt - a.createdAt).slice(0, 40)
    if (query.trim()) {
      const q = query.toLowerCase()
      items = items.filter((i) =>
        i.title.toLowerCase().includes(q) || i.description.toLowerCase().includes(q) ||
        i.tags.some((t) => t.toLowerCase().includes(q)) || i.kind.includes(q))
    }
    return [...items].sort((a, b) => a.position - b.position)
  }, [state.items, view, query, isUnlocked])

  const addItems = useCallback((newItems: Item[]) => {
    setState((s) => ({ ...s, items: [...s.items, ...newItems] }))
  }, [])

  const currentFolderId = view.type === 'folder' ? view.id : null

  const handleFiles = useCallback(async (files: FileList | File[]) => {
    const out: Item[] = []
    for (const file of [...files]) {
      const dataUrl = await new Promise<string>((resolve) => {
        const r = new FileReader(); r.onload = () => resolve(r.result as string); r.readAsDataURL(file)
      })
      out.push({
        id: uid(), folderId: currentFolderId,
        kind: file.type.startsWith('image/') ? 'image' : 'file',
        title: file.name, description: '', url: dataUrl, mime: file.type,
        tags: [], position: Date.now() + out.length, createdAt: Date.now(),
      })
    }
    addItems(out)
  }, [addItems, currentFolderId])

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])]
      if (files.length) handleFiles(files)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [handleFiles])

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e
    if (!over) return
    const activeId = String(active.id); const overId = String(over.id)
    if (overId.startsWith('folder:')) {
      const folderId = overId.slice(7)
      setState((s) => ({ ...s, items: s.items.map((i) => i.id === activeId ? { ...i, folderId } : i) }))
      return
    }
    if (activeId !== overId) {
      setState((s) => {
        const ids = visibleItems.map((i) => i.id)
        const from = ids.indexOf(activeId); const to = ids.indexOf(overId)
        if (from < 0 || to < 0) return s
        const reordered = arrayMove(visibleItems, from, to)
        const pos = new Map(reordered.map((i, idx) => [i.id, idx]))
        return { ...s, items: s.items.map((i) => pos.has(i.id) ? { ...i, position: pos.get(i.id)! } : i) }
      })
    }
  }

  async function unlockFolder(folder: Folder) {
    const lock = state.locks.find((l) => l.folderId === folder.id)
    if (!lock) return
    const pin = prompt(`PIN da pasta “${folder.name}”:`)
    if (pin === null) return
    if (await hashPin(pin, lock.pinSalt) === lock.pinHash) {
      setUnlocked((u) => ({ ...u, [folder.id]: Date.now() }))
      setView({ type: 'folder', id: folder.id })
    } else alert('PIN incorreto.')
  }

  async function toggleLock(folder: Folder) {
    if (lockedIds.has(folder.id)) {
      if (!confirm(`Remover a senha da pasta “${folder.name}”?`)) return
      setState((s) => ({ ...s, locks: s.locks.filter((l) => l.folderId !== folder.id) }))
      return
    }
    const pin = prompt(`Defina um PIN/senha para “${folder.name}”:`)
    if (!pin) return
    const salt = randomSalt()
    const pinHash = await hashPin(pin, salt)
    setState((s) => ({ ...s, locks: [...s.locks, { folderId: folder.id, pinHash, pinSalt: salt }] }))
    setUnlocked((u) => ({ ...u, [folder.id]: Date.now() }))
  }

  function createFolder(parentId: string | null) {
    const name = prompt('Nome da pasta:')
    if (!name?.trim()) return
    const folder: Folder = {
      id: uid(), parentId, name: name.trim(),
      color: COLORS[state.folders.length % COLORS.length], icon: '📁',
      position: state.folders.length, createdAt: Date.now(),
    }
    setState((s) => ({ ...s, folders: [...s.folders, folder] }))
    setView({ type: 'folder', id: folder.id })
  }

  function addLinkOrNote(kind: 'link' | 'note') {
    if (kind === 'link') {
      const url = prompt('URL do link:')
      if (!url?.trim()) return
      const title = prompt('Título:', url) ?? url
      addItems([{ id: uid(), folderId: currentFolderId, kind, title, description: '', url: url.trim(), tags: [], position: Date.now(), createdAt: Date.now() }])
    } else {
      const item: Item = { id: uid(), folderId: currentFolderId, kind, title: '', description: '', body: '', tags: [], position: Date.now(), createdAt: Date.now() }
      addItems([item])
      setNoteId(item.id)
    }
  }

  const previewIndex = visibleItems.findIndex((i) => i.id === previewId)
  const preview = previewIndex >= 0 ? visibleItems[previewIndex] : null

  if (!appUnlocked) {
    const submit = async () => {
      if (lockInput.length < 4) { setLockError('Use pelo menos 4 caracteres.'); return }
      if (!appLock) {
        const salt = randomSalt()
        const lock = { hash: await hashPin(lockInput, salt), salt }
        localStorage.setItem('biblioteca:app-lock', JSON.stringify(lock))
        setAppLock(lock)
      } else if (await hashPin(lockInput, appLock.salt) !== appLock.hash) {
        setLockError('Senha incorreta.'); setLockInput(''); return
      }
      sessionStorage.setItem('biblioteca:unlocked', '1')
      setAppUnlocked(true); setLockInput(''); setLockError('')
    }
    return (
      <div className="grid min-h-screen place-items-center bg-stone-100 p-4 text-stone-900 dark:bg-zinc-950 dark:text-zinc-50">
        <div className="anim-pop w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-8 text-center shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-5xl">📚</div>
          <h1 className="mt-3 text-2xl font-bold">Biblioteca</h1>
          <p className="mt-1 text-sm text-stone-500">{appLock ? 'Digite sua senha para entrar.' : 'Crie uma senha para proteger sua biblioteca neste aparelho.'}</p>
          <input type="password" autoFocus value={lockInput} onChange={(e) => setLockInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()} placeholder={appLock ? 'Senha' : 'Nova senha'}
            className="mt-5 w-full rounded-xl border border-stone-200 bg-transparent px-4 py-3 text-center text-lg outline-none focus:border-blue-500 dark:border-zinc-800" />
          {lockError && <p className="mt-2 text-sm text-red-500">{lockError}</p>}
          <button className="btn-primary mt-4 w-full py-3" onClick={submit}>{appLock ? 'Entrar' : 'Criar senha e entrar'}</button>
          {!appLock && <p className="mt-3 text-xs text-stone-400">Guarde essa senha: sem ela, não dá para abrir a biblioteca neste aparelho.</p>}
        </div>
      </div>
    )
  }


  return (
    <DndContext sensors={sensors} onDragEnd={onDragEnd}>
      <div className="flex min-h-screen bg-stone-100 text-stone-900 dark:bg-zinc-950 dark:text-zinc-50"
        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files) }}>
        {dragOver && <div className="pointer-events-none fixed inset-4 z-50 grid place-items-center rounded-3xl border-2 border-dashed border-blue-500 bg-blue-500/10 text-lg font-semibold">Solte para adicionar à biblioteca</div>}

        {drawer && <div className="fixed inset-0 z-30 bg-black/50 md:hidden" onClick={() => setDrawer(false)} />}
        <aside className={`fixed inset-y-0 left-0 z-40 flex h-full w-72 shrink-0 flex-col border-r border-stone-200 bg-white p-4 shadow-2xl transition-transform dark:border-zinc-800 dark:bg-zinc-900 md:sticky md:top-0 md:h-screen md:w-64 md:translate-x-0 md:bg-white/60 md:shadow-none md:dark:bg-zinc-900/60 ${drawer ? 'translate-x-0' : '-translate-x-full'}`}>
          <h1 className="px-2 text-xl font-bold">Biblioteca<span className="text-blue-500">.</span></h1>
          <p className="px-2 pb-4 text-xs text-stone-500 dark:text-zinc-500">seu acervo pessoal</p>
          <nav className="space-y-1 text-sm">
            <SideButton active={view.type === 'all'} onClick={() => { setView({ type: 'all' }); setDrawer(false) }}>▦ Tudo</SideButton>
            <SideButton active={view.type === 'recent'} onClick={() => { setView({ type: 'recent' }); setDrawer(false) }}>◷ Recentes</SideButton>
          </nav>
          <div className="mt-6 flex items-center justify-between px-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">Pastas</span>
            <button className="rounded-md px-2 py-0.5 text-lg leading-none hover:bg-stone-200 dark:hover:bg-zinc-800" onClick={() => createFolder(null)} title="Nova pasta">+</button>
          </div>
          <nav className="mt-2 flex-1 space-y-1 overflow-y-auto text-sm">
            {state.folders.filter((f) => !f.parentId).sort((a, b) => a.position - b.position).map((f) => (
              <FolderTree key={f.id} folder={f} state={state} view={view} lockedIds={lockedIds} isUnlocked={isUnlocked}
                onOpen={(folder) => { setDrawer(false); lockedIds.has(folder.id) && !isUnlocked(folder.id) ? unlockFolder(folder) : setView({ type: 'folder', id: folder.id }) }}
                onCreateSub={createFolder} onToggleLock={toggleLock}
                onRename={(folder) => setEditingFolder(folder)}
                onDelete={(folder) => { if (confirm(`Excluir a pasta “${folder.name}”? Os itens voltam para “Tudo”.`)) setState((s) => ({ folders: s.folders.filter((x) => x.id !== folder.id && x.parentId !== folder.id), locks: s.locks.filter((l) => l.folderId !== folder.id), items: s.items.map((i) => i.folderId === folder.id ? { ...i, folderId: null } : i) })) }}
                onStyle={(folder) => setEditingFolder(folder)}
                onLongPress={(folder) => setSheetFolder(folder)}
              />
            ))}
          </nav>
          <button className="mt-4 rounded-xl border border-stone-200 px-3 py-2 text-sm dark:border-zinc-800" onClick={() => setDark(!dark)}>
            {dark ? '☀ Modo claro' : '☾ Modo escuro'}
          </button>
        </aside>

        <main className="min-w-0 flex-1 p-4 md:p-8">
          <header className="sticky top-0 z-20 -mx-4 mb-6 flex flex-wrap items-center gap-2 bg-stone-100/85 px-4 py-3 backdrop-blur dark:bg-zinc-950/85 md:-mx-8 md:px-8">
            <button className="btn md:hidden" onClick={() => setDrawer(true)} aria-label="Abrir pastas">☰</button>
            <h2 className="max-w-[45vw] truncate text-xl font-bold md:max-w-none md:text-2xl">
              {view.type === 'all' ? 'Tudo' : view.type === 'recent' ? 'Recentes' : state.folders.find((f) => f.id === view.id)?.name ?? 'Pasta'}
            </h2>
            <span className="text-sm text-stone-500">{visibleItems.length} itens</span>
            <div className="ml-auto flex flex-wrap gap-2">
              <button className="btn" onClick={() => setSearchOpen(true)}>Buscar <kbd className="hidden opacity-60 md:inline">Ctrl+K</kbd></button>
              <button className="btn" onClick={() => setLayout(layout === 'grid' ? 'list' : 'grid')}>{layout === 'grid' ? '☰ Lista' : '▦ Grade'}</button>
              <button className="btn" onClick={() => photoRef.current?.click()}>📷 Foto</button>
              <button className="btn" onClick={() => addLinkOrNote('link')}>+ Link</button>
              <button className="btn" onClick={() => addLinkOrNote('note')}>+ Nota</button>
              <button className="btn-primary" onClick={() => fileRef.current?.click()}>+ Upload</button>
              <input ref={fileRef} type="file" multiple hidden onChange={(e) => e.target.files && handleFiles(e.target.files)} />
              <input ref={photoRef} type="file" accept="image/*" multiple hidden onChange={(e) => e.target.files && handleFiles(e.target.files)} />
            </div>
          </header>

          <div className="mb-4 flex gap-2 overflow-x-auto md:hidden">
            <button className="btn shrink-0" onClick={() => setView({ type: 'all' })}>Tudo</button>
            {state.folders.map((f) => (
              <button key={f.id} className="btn shrink-0" onClick={() => lockedIds.has(f.id) && !isUnlocked(f.id) ? unlockFolder(f) : setView({ type: 'folder', id: f.id })}>
                {lockedIds.has(f.id) && !isUnlocked(f.id) ? '🔒 ' : ''}{f.name}
              </button>
            ))}
            <button className="btn shrink-0" onClick={() => createFolder(null)}>+ Pasta</button>
          </div>

          {view.type === 'folder' && lockedIds.has(view.id) && isUnlocked(view.id) && (
            <button className="btn mb-4" onClick={() => { setUnlocked((u) => { const n = { ...u }; delete n[view.id]; return n }); setView({ type: 'all' }) }}>
              🔒 Trancar novamente
            </button>
          )}

          {visibleItems.length === 0 ? (
            <div className="grid place-items-center rounded-3xl border border-dashed border-stone-300 py-24 text-center dark:border-zinc-800">
              <div className="text-5xl">✦</div>
              <p className="mt-4 font-semibold">Nada por aqui ainda</p>
              <p className="mt-1 max-w-sm text-sm text-stone-500">Arraste imagens e arquivos para esta tela<span className="hidden md:inline">, cole com Ctrl+V</span> ou use os botões de Foto, Link, Nota e Upload.</p>
            </div>
          ) : layout === 'grid' ? (
            <SortableContext items={visibleItems.map((i) => i.id)} strategy={rectSortingStrategy}>
              <div className="masonry">
                {visibleItems.map((item) => <ItemCard key={item.id} item={item} onOpen={() => item.kind === 'note' ? setNoteId(item.id) : setPreviewId(item.id)} onLongPress={() => setSheetItem(item)} />)}
              </div>
            </SortableContext>
          ) : (
            <div className="divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
              {visibleItems.map((item) => (
                <button key={item.id} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-stone-50 dark:hover:bg-zinc-800/60" onClick={() => setPreviewId(item.id)}>
                  <span>{item.kind === 'image' ? '🖼' : item.kind === 'link' ? '↗' : item.kind === 'note' ? '✎' : '▤'}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{item.title}</span>
                  <span className="text-xs text-stone-500">{item.tags.join(' · ')}</span>
                  <span className="text-xs text-stone-400">{new Date(item.createdAt).toLocaleDateString('pt-BR')}</span>
                </button>
              ))}
            </div>
          )}
        </main>

        <nav className="fixed inset-x-3 bottom-3 z-30 flex items-center justify-around rounded-2xl border border-stone-200 bg-white/90 py-2 shadow-xl backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90 md:hidden">
          <button className="px-3 py-1 text-sm" onClick={() => setView({ type: 'all' })}>▦<br/>Tudo</button>
          <button className="px-3 py-1 text-sm" onClick={() => setView({ type: 'recent' })}>◷<br/>Recentes</button>
          <button className="grid h-12 w-12 place-items-center rounded-full bg-blue-600 text-2xl text-white shadow-lg" onClick={() => fileRef.current?.click()} aria-label="Adicionar">+</button>
          <button className="px-3 py-1 text-sm" onClick={() => setSearchOpen(true)}>⌕<br/>Buscar</button>
          <button className="px-3 py-1 text-sm" onClick={() => setDrawer(true)}>📁<br/>Pastas</button>
        </nav>
        <div className="h-20 md:hidden" />

        {editingFolder && (
          <div className="anim-fade fixed inset-0 z-40 grid place-items-end bg-black/50 p-0 sm:place-items-center sm:p-4" onClick={() => setEditingFolder(null)}>
            <div className="anim-sheet w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-zinc-900 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-lg font-bold">Editar pasta</h3>
              <label className="mt-4 block text-xs font-semibold uppercase tracking-wider text-stone-500">Nome</label>
              <input value={editingFolder.name} onChange={(e) => setEditingFolder({ ...editingFolder, name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-transparent px-3 py-2.5 outline-none focus:border-blue-500 dark:border-zinc-800" />
              <label className="mt-4 block text-xs font-semibold uppercase tracking-wider text-stone-500">Cor</label>
              <div className="mt-2 flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button key={c} aria-label={c} onClick={() => setEditingFolder({ ...editingFolder, color: c })}
                    className={`h-9 w-9 rounded-full transition ${editingFolder.color === c ? 'ring-2 ring-offset-2 ring-blue-500 dark:ring-offset-zinc-900' : ''}`} style={{ background: c }} />
                ))}
              </div>
              <label className="mt-4 block text-xs font-semibold uppercase tracking-wider text-stone-500">Ícone</label>
              <div className="mt-2 flex flex-wrap gap-2">
                {ICONS.map((icon) => (
                  <button key={icon} onClick={() => setEditingFolder({ ...editingFolder, icon })}
                    className={`grid h-10 w-10 place-items-center rounded-xl border text-lg ${editingFolder.icon === icon ? 'border-blue-500 bg-blue-500/10' : 'border-stone-200 dark:border-zinc-800'}`}>{icon}</button>
                ))}
              </div>
              <div className="mt-6 flex gap-2">
                <button className="btn" onClick={() => { toggleLock(editingFolder); setEditingFolder(null) }}>
                  {lockedIds.has(editingFolder.id) ? '🔓 Remover PIN' : '🔒 Proteger com PIN'}
                </button>
                <button className="btn-primary ml-auto" onClick={() => {
                  setState((s) => ({ ...s, folders: s.folders.map((x) => x.id === editingFolder.id ? editingFolder : x) }))
                  setEditingFolder(null)
                }}>Salvar</button>
              </div>
            </div>
          </div>
        )}

        {sheetFolder && (
          <div className="fixed inset-0 z-50 bg-black/50" onClick={() => setSheetFolder(null)}>
            <div className="anim-sheet absolute inset-x-0 bottom-0 rounded-t-3xl bg-white p-4 pb-8 shadow-2xl dark:bg-zinc-900 sm:inset-x-auto sm:left-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:rounded-3xl sm:bottom-6"
              onClick={(e) => e.stopPropagation()}>
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-stone-300 dark:bg-zinc-700" />
              <h3 className="flex items-center gap-2 px-2 text-lg font-bold"><span style={{ color: sheetFolder.color }}>{sheetFolder.icon}</span>{sheetFolder.name}</h3>
              <div className="mt-3 divide-y divide-stone-100 dark:divide-zinc-800">
                <SheetButton onClick={() => { setSheetFolder(null); setDrawer(false); lockedIds.has(sheetFolder.id) && !isUnlocked(sheetFolder.id) ? unlockFolder(sheetFolder) : setView({ type: 'folder', id: sheetFolder.id }) }}>📂 Abrir pasta</SheetButton>
                <SheetButton onClick={() => { setEditingFolder(sheetFolder); setSheetFolder(null) }}>✎ Editar nome, cor e ícone</SheetButton>
                <SheetButton onClick={() => { const id = sheetFolder.id; setSheetFolder(null); createFolder(id) }}>+ Nova subpasta</SheetButton>
                <SheetButton onClick={() => { toggleLock(sheetFolder); setSheetFolder(null) }}>{lockedIds.has(sheetFolder.id) ? '🔓 Remover PIN' : '🔒 Proteger com PIN'}</SheetButton>
                <SheetButton danger onClick={() => {
                  const folder = sheetFolder; setSheetFolder(null)
                  if (confirm(`Excluir a pasta “${folder.name}”? Os itens voltam para “Tudo”.`))
                    setState((st) => ({ folders: st.folders.filter((x) => x.id !== folder.id && x.parentId !== folder.id), locks: st.locks.filter((l) => l.folderId !== folder.id), items: st.items.map((i) => i.folderId === folder.id ? { ...i, folderId: null } : i) }))
                }}>🗑 Excluir pasta</SheetButton>
              </div>
              <button className="btn mt-3 w-full" onClick={() => setSheetFolder(null)}>Cancelar</button>
            </div>
          </div>
        )}

        {sheetItem && (
          <div className="fixed inset-0 z-50 bg-black/50" onClick={() => setSheetItem(null)}>
            <div className="anim-sheet absolute inset-x-0 bottom-0 rounded-t-3xl bg-white p-4 pb-8 shadow-2xl dark:bg-zinc-900 sm:inset-x-auto sm:left-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:rounded-3xl sm:bottom-6"
              onClick={(e) => e.stopPropagation()}>
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-stone-300 dark:bg-zinc-700" />
              <h3 className="truncate px-2 text-lg font-bold">{sheetItem.title}</h3>
              <div className="mt-3 divide-y divide-stone-100 dark:divide-zinc-800">
                <SheetButton onClick={() => { sheetItem.kind === 'note' ? setNoteId(sheetItem.id) : setPreviewId(sheetItem.id); setSheetItem(null) }}>⤢ Abrir / editar</SheetButton>
                {sheetItem.url && <SheetButton onClick={() => { window.open(sheetItem.url, '_blank'); setSheetItem(null) }}>{sheetItem.kind === 'link' ? '↗ Abrir link' : '⬇ Baixar arquivo'}</SheetButton>}
                <SheetButton danger onClick={() => {
                  const item = sheetItem; setSheetItem(null)
                  if (confirm('Excluir este item?')) setState((st) => ({ ...st, items: st.items.filter((i) => i.id !== item.id) }))
                }}>🗑 Excluir item</SheetButton>
              </div>
              <button className="btn mt-3 w-full" onClick={() => setSheetItem(null)}>Cancelar</button>
            </div>
          </div>
        )}

        {noteId && (() => {
          const note = state.items.find((i) => i.id === noteId)
          if (!note) return null
          const update = (patch: Partial<Item>) => setState((st) => ({ ...st, items: st.items.map((i) => i.id === note.id ? { ...i, ...patch } : i) }))
          const words = note.body?.trim() ? note.body.trim().split(/\s+/).length : 0
          return (
            <div className="anim-fade fixed inset-0 z-50 flex flex-col bg-[#fffdf5] text-stone-900 dark:bg-zinc-950 dark:text-zinc-50">
              <header className="flex items-center gap-3 border-b border-stone-200/70 px-4 py-3 dark:border-zinc-800 md:px-8">
                <button className="btn" onClick={() => { if (!note.title.trim() && !note.body?.trim()) setState((st) => ({ ...st, items: st.items.filter((i) => i.id !== note.id) })); setNoteId(null) }}>← Voltar</button>
                <span className="text-sm text-stone-500">{words} palavras · salvo automaticamente</span>
                <button className="btn ml-auto" onClick={() => { if (confirm('Excluir esta nota?')) { setState((st) => ({ ...st, items: st.items.filter((i) => i.id !== note.id) })); setNoteId(null) } }}>🗑</button>
              </header>
              <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-6 md:px-8">
                <input autoFocus={!note.title} value={note.title} onChange={(e) => update({ title: e.target.value })}
                  placeholder="Título da nota" className="w-full bg-transparent text-3xl font-bold outline-none placeholder:text-stone-300 dark:placeholder:text-zinc-700" />
                <input value={note.tags.join(', ')} onChange={(e) => update({ tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) })}
                  placeholder="tags, separadas, por vírgula" className="mt-3 w-full bg-transparent text-sm text-stone-500 outline-none placeholder:text-stone-300 dark:placeholder:text-zinc-700" />
                <textarea autoFocus={!!note.title} value={note.body ?? ''} onChange={(e) => update({ body: e.target.value })}
                  placeholder="Escreva aqui…" className="mt-5 w-full flex-1 resize-none bg-transparent text-[17px] leading-8 outline-none placeholder:text-stone-300 dark:placeholder:text-zinc-700" />
              </div>
            </div>
          )
        })()}

        {searchOpen && (
          <div className="anim-fade fixed inset-0 z-40 bg-black/50 p-4" onClick={() => setSearchOpen(false)}>
            <div className="anim-pop mx-auto mt-24 w-full max-w-xl rounded-2xl bg-white p-3 shadow-2xl dark:bg-zinc-900" onClick={(e) => e.stopPropagation()}>
              <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nome, tag ou tipo…"
                className="w-full rounded-xl border border-stone-200 bg-transparent px-4 py-3 outline-none dark:border-zinc-800" />
              <p className="px-2 pt-2 text-xs text-stone-500">{visibleItems.length} resultado(s) — pastas trancadas não aparecem aqui. <span className="hidden md:inline">Esc fecha.</span></p>
            </div>
          </div>
        )}

        {preview && (
          <div className="anim-fade fixed inset-0 z-40 grid place-items-center bg-black/70 p-4" onClick={() => setPreviewId(null)}>
            <div className="anim-pop max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-5 dark:bg-zinc-900" onClick={(e) => e.stopPropagation()}>
              {preview.kind === 'image' && preview.url && <img src={preview.url} alt={preview.title} className="mx-auto max-h-[60vh] rounded-2xl object-contain" />}
              {preview.kind === 'note' && <p className="whitespace-pre-wrap rounded-2xl bg-stone-100 p-5 dark:bg-zinc-800">{preview.body}</p>}
              {preview.kind === 'link' && preview.url && <a className="block break-all rounded-2xl bg-stone-100 p-5 text-blue-600 dark:bg-zinc-800" href={preview.url} target="_blank" rel="noreferrer">{preview.url}</a>}
              {preview.kind === 'file' && <p className="rounded-2xl bg-stone-100 p-5 dark:bg-zinc-800">Arquivo: {preview.title} ({preview.mime || 'tipo desconhecido'})</p>}
              <input value={preview.title} onChange={(e) => setState((s) => ({ ...s, items: s.items.map((i) => i.id === preview.id ? { ...i, title: e.target.value } : i) }))}
                className="mt-4 w-full bg-transparent text-xl font-bold outline-none" />
              <textarea value={preview.description} placeholder="Descrição…" rows={2}
                onChange={(e) => setState((s) => ({ ...s, items: s.items.map((i) => i.id === preview.id ? { ...i, description: e.target.value } : i) }))}
                className="mt-2 w-full rounded-xl border border-stone-200 bg-transparent p-3 outline-none dark:border-zinc-800" />
              <input value={preview.tags.join(', ')} placeholder="tags, separadas, por vírgula"
                onChange={(e) => setState((s) => ({ ...s, items: s.items.map((i) => i.id === preview.id ? { ...i, tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) } : i) }))}
                className="mt-2 w-full rounded-xl border border-stone-200 bg-transparent p-3 outline-none dark:border-zinc-800" />
              <label className="mt-3 block text-xs font-semibold uppercase tracking-wider text-stone-500">Pasta</label>
              <select value={preview.folderId ?? ''} onChange={(e) => setState((s) => ({ ...s, items: s.items.map((i) => i.id === preview.id ? { ...i, folderId: e.target.value || null } : i) }))}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-transparent p-3 outline-none dark:border-zinc-800 dark:bg-zinc-900">
                <option value="">Sem pasta (Tudo)</option>
                {state.folders.map((f) => <option key={f.id} value={f.id}>{f.icon} {f.name}</option>)}
              </select>
              <div className="mt-4 flex flex-wrap gap-2">
                <button className="btn" disabled={previewIndex <= 0} onClick={() => setPreviewId(visibleItems[previewIndex - 1].id)}>← Anterior</button>
                <button className="btn" disabled={previewIndex >= visibleItems.length - 1} onClick={() => setPreviewId(visibleItems[previewIndex + 1].id)}>Próximo →</button>
                {preview.url && <a className="btn" href={preview.url} download={preview.kind === 'link' ? undefined : preview.title} target={preview.kind === 'link' ? '_blank' : undefined} rel="noreferrer">{preview.kind === 'link' ? 'Abrir link' : 'Baixar'}</a>}
                <button className="btn" onClick={() => { if (confirm('Excluir este item?')) { setState((s) => ({ ...s, items: s.items.filter((i) => i.id !== preview.id) })); setPreviewId(null) } }}>Excluir</button>
                <button className="btn-primary ml-auto" onClick={() => setPreviewId(null)}>Fechar</button>
              </div>
            </div>
          </div>
        )}
      </div>
      <style>{`.btn{border:1px solid rgb(0 0 0/.12);border-radius:12px;padding:8px 14px;font-size:14px;background:transparent}.dark .btn{border-color:rgb(255 255 255/.14)}.btn:hover{border-color:#3b82f6}.btn:disabled{opacity:.4}.btn-primary{background:#2563eb;color:#fff;border-radius:12px;padding:8px 16px;font-size:14px;font-weight:600}`}</style>
    </DndContext>
  )
}

function SheetButton({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return <button onClick={onClick} className={`block w-full rounded-xl px-3 py-3.5 text-left text-[15px] active:bg-stone-100 dark:active:bg-zinc-800 ${danger ? 'text-red-500' : ''}`}>{children}</button>
}

function useLongPress(onLongPress: () => void) {
  const timer = useRef<number | null>(null)
  const fired = useRef(false)
  return {
    onPointerDown: () => {
      fired.current = false
      timer.current = window.setTimeout(() => { fired.current = true; navigator.vibrate?.(30); onLongPress() }, 500)
    },
    onPointerUp: () => { if (timer.current) clearTimeout(timer.current) },
    onPointerLeave: () => { if (timer.current) clearTimeout(timer.current) },
    onPointerMove: () => { if (timer.current) clearTimeout(timer.current) },
    onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); onLongPress() },
    onClickCapture: (e: React.MouseEvent) => { if (fired.current) { e.preventDefault(); e.stopPropagation(); fired.current = false } },
  }
}

function SideButton({ children, active, onClick }: { children: React.ReactNode; active: boolean; onClick: () => void }) {
  return <button onClick={onClick} className={`block w-full rounded-xl px-3 py-2 text-left ${active ? 'bg-stone-900 text-white dark:bg-white dark:text-zinc-900' : 'hover:bg-stone-200/70 dark:hover:bg-zinc-800'}`}>{children}</button>
}

function FolderTree(props: {
  folder: Folder; state: LibraryState; view: View; lockedIds: Set<string>
  isUnlocked: (id: string | null) => boolean
  onOpen: (f: Folder) => void; onCreateSub: (parentId: string) => void
  onToggleLock: (f: Folder) => void; onRename: (f: Folder) => void
  onDelete: (f: Folder) => void; onStyle: (f: Folder) => void; onLongPress: (f: Folder) => void
}) {
  const { folder, state } = props
  const { setNodeRef, isOver } = useDroppable({ id: `folder:${folder.id}` })
  const locked = props.lockedIds.has(folder.id) && !props.isUnlocked(folder.id)
  const active = props.view.type === 'folder' && props.view.id === folder.id
  const children = state.folders.filter((f) => f.parentId === folder.id).sort((a, b) => a.position - b.position)
  const count = state.items.filter((i) => i.folderId === folder.id).length
  const longPress = useLongPress(() => props.onLongPress(folder))
  return (
    <div>
      <div ref={setNodeRef} {...longPress} className={`group flex select-none items-center gap-1 rounded-xl px-2 py-2.5 md:py-1.5 ${isOver ? 'bg-blue-500/20 outline outline-1 outline-blue-500' : ''} ${active ? 'bg-stone-900 text-white dark:bg-white dark:text-zinc-900' : 'hover:bg-stone-200/70 dark:hover:bg-zinc-800'}`}>
        <button className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => props.onOpen(folder)}>
          <span style={{ color: folder.color }}>{locked ? '🔒' : folder.icon}</span>
          <span className="truncate">{folder.name}</span>
          <span className="ml-auto text-xs opacity-50">{locked ? '' : count}</span>
        </button>
        <button className="shrink-0 rounded-lg px-2 py-1 text-lg leading-none opacity-70 hover:bg-stone-200 dark:hover:bg-zinc-800 md:hidden"
          aria-label="Opções da pasta" onClick={(e) => { e.stopPropagation(); props.onLongPress(folder) }}>⋯</button>
        <span className="hidden shrink-0 gap-0.5 group-hover:flex">
          <button title="Nova subpasta" onClick={() => props.onCreateSub(folder.id)}>+</button>
          <button title="Cor/ícone" onClick={() => props.onStyle(folder)}>◐</button>
          <button title={props.lockedIds.has(folder.id) ? 'Remover senha' : 'Proteger com PIN'} onClick={() => props.onToggleLock(folder)}>🔒</button>
          <button title="Renomear" onClick={() => props.onRename(folder)}>✎</button>
          <button title="Excluir" onClick={() => props.onDelete(folder)}>×</button>
        </span>
      </div>
      {children.length > 0 && (
        <div className="ml-4 border-l border-stone-200 pl-2 dark:border-zinc-800">
          {children.map((child) => <FolderTree key={child.id} {...props} folder={child} />)}
        </div>
      )}
    </div>
  )
}

function ItemCard({ item, onOpen, onLongPress }: { item: Item; onOpen: () => void; onLongPress: () => void }) {
  const longPress = useLongPress(onLongPress)
  const sortable = useSortable({ id: item.id })
  const draggable = useDraggable({ id: item.id })
  const ref = (node: HTMLElement | null) => { sortable.setNodeRef(node); draggable.setNodeRef(node) }
  const style = { transform: CSS.Transform.toString(sortable.transform), transition: sortable.transition, opacity: sortable.isDragging ? 0.5 : 1 }
  return (
    <article ref={ref} style={style} {...sortable.attributes} {...sortable.listeners} {...longPress}
      className="anim-card group cursor-grab overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-xl active:cursor-grabbing dark:border-zinc-800 dark:bg-zinc-900"
      onDoubleClick={onOpen}>
      {item.kind === 'image' && item.url
        ? <img src={item.url} alt={item.title} className="w-full object-cover transition duration-500 group-hover:scale-[1.03]" draggable={false} />
        : <div className="p-5">
            <div className="text-2xl">{item.kind === 'link' ? '↗' : item.kind === 'note' ? '✎' : '▤'}</div>
            {item.kind === 'note' && <p className="mt-2 line-clamp-5 whitespace-pre-wrap text-sm text-stone-600 dark:text-zinc-400">{item.body}</p>}
            {item.kind === 'link' && <p className="mt-2 break-all text-sm text-blue-600">{item.url}</p>}
          </div>}
      <div className="flex items-start gap-2 p-4">
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold">{item.title}</h3>
          {item.tags.length > 0 && <p className="mt-1 text-xs text-stone-500">{item.tags.map((t) => `#${t}`).join(' ')}</p>}
        </div>
        <button className="shrink-0 rounded-lg px-2 py-1 text-sm hover:bg-stone-100 dark:hover:bg-zinc-800" onClick={(e) => { e.stopPropagation(); onOpen() }} title="Abrir">⤢</button>
      </div>
    </article>
  )
}
