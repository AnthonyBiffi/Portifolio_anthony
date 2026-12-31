# Biblioteca

Acervo pessoal visual — imagens, links, arquivos e notas em pastas,
com pastas privadas protegidas por PIN. No ar em
https://biblioteca.anthonybiffi.dev.br

## Estrutura

```
biblioteca/
  index.html
  src/
    main.tsx        entrada
    App.tsx         layout, sidebar, grid/lista, drag and drop, busca, lightbox
    types.ts        Folder, Item, FolderLock
    store.ts        camada de dados (hoje localStorage; interface pronta p/ Supabase)
    crypto.ts       hash de PIN com salt (SHA-256 via Web Crypto)
    index.css       Tailwind + tema claro/escuro
  supabase/
    schema.sql      tabelas folders/items/tags/folder_locks + RLS + Storage
```

## Rodar

```bash
npm install
npm run dev
npm run build   # gera dist/, pronto para a Vercel
```

## Persistência

O MVP guarda tudo no navegador (localStorage; arquivos como data URL,
limite prático de alguns MB). A camada em `src/store.ts` isola a leitura/
escrita para trocar por Supabase (Auth + PostgreSQL + Storage) sem mexer
na UI — schema em `supabase/schema.sql`, com RLS por usuário.

## Segurança das pastas privadas

O PIN nunca é salvo em texto puro: guarda-se `SHA-256(salt + PIN)`.
Itens de pasta trancada não são renderizados (nem thumbnail, nem busca,
nem recentes) antes do desbloqueio, e a pasta tranca de novo após
5 minutos de inatividade ou pelo botão "Trancar".
