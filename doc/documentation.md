# Documentation — hangar-v2-00 audio-merger

> Générée automatiquement le 2026-02-21 — mise à jour le 2026-12-05.

---

## Résumé du projet

Outil local de **fusion de fichiers MP3**. L'utilisateur sélectionne un dossier source, choisit des fichiers audio, configure une stratégie de découpage (par nombre de fichiers ou par taille en Mo), puis lance la fusion. Le résultat est un ou plusieurs fichiers MP3 consolidés.

---

## Architecture

```
hangar-v2-00 audio-merger/
├── package.json              # Lanceur racine (concurrently)
├── README.md                 # Documentation vitrine GitHub
├── LICENSE                   # Licence ISC (2026, divadparad-gmail)
├── .gitignore                # Exclusions Git (node_modules, .env, dist, *.map, etc.)
├── START.bat / start.ps1     # Lanceur rapide Windows (backend + frontend + navigateur)
├── STOP.bat / stop.ps1       # Arrêt propre des processus serveurs via .pids
├── doc/documentation.md      # Documentation technique interne
├── tools/
│   ├── server/               # Backend Express (Node.js + TypeScript)
│   │   └── src/
│   │       ├── index.ts      # Entrée serveur, CORS, routes système
│   │       ├── routes/       # audio.routes.ts
│   │       └── services/
│   │           ├── audioService.ts  # Détection FFmpeg, scan dossier
│   │           └── mergeService.ts  # Logique de fusion MP3 (FFmpeg)
│   └── client/               # Frontend React + Vite + Shadcn/Tailwind
│       └── src/
│           ├── App.tsx        # Composant principal, toute la logique UI
│           ├── types.ts       # Interfaces TypeScript partagées
│           └── components/ui/ # Composants Shadcn (Button, Card, etc.)
└── .agent/
    └── rules/
        └── rules-doc.md      # Règle de documentation automatique
```

---

## Stack technique

| Couche    | Technologie                          |
|-----------|--------------------------------------|
| Frontend  | React 19 + TypeScript + Vite         |
| Styling   | Tailwind CSS + Shadcn/ui             |
| Backend   | Express.js + TypeScript              |
| Audio     | FFmpeg (détection + fusion via CLI)  |
| OS Bridge | PowerShell (sélecteur de dossier Windows) |

---

## Ports & Adresses

| Service       | URL                     |
|---------------|-------------------------|
| Frontend      | http://localhost:5173   |
| Backend API   | http://localhost:3001   |

---

## API Backend

### Système
| Route | Méthode | Description |
|-------|---------|-------------|
| `/api/system/status` | GET | Vérifie si le serveur et FFmpeg sont dispos |
| `/api/system/select-folder` | POST | Ouvre le sélecteur de dossier Windows (PowerShell) |
| `/api/system/open-folder` | POST | Ouvre un dossier dans l'explorateur |

### Audio
| Route | Méthode | Description |
|-------|---------|-------------|
| `/api/audio/*` | — | Routes gérées par `audio.routes.ts` |

---

## Types principaux (`types.ts`)

```typescript
FileInfo       // id, filename, sizeBytes, durationSeconds
ScanResult     // directory, files[], totalFiles, totalDurationSeconds
MergeOptions   // strategy ('count'|'size_mb'), targetValue, keepMetadata, outputDirectory, outputFileNamePrefix
MergePayload   // sourceDirectory, fileIds[], outputOptions
JobStatus      // jobId, status ('pending'|'processing'|'completed'|'error'), progressPercent
```

---

## Démarrage

```bash
# Depuis la racine du projet
npm start
# Lance simultanément le backend (port 3001) et le frontend (port 5173)
```

---

## Points techniques importants

- **FFmpeg requis** : le backend vérifie sa présence au démarrage via `checkFFmpeg()`. Sans FFmpeg installé et dans le PATH, les fusions échouent.
- **Windows-only pour le sélecteur de dossier** : la route `select-folder` utilise un hack PowerShell avec `OpenFileDialog`. Non fonctionnel sur macOS/Linux.
- **CORS** : restreint à `localhost:5173` et `127.0.0.1:5173`.
- **Jobs asynchrones** : la fusion est un job avec suivi de progression (`JobStatus`), probablement via polling depuis le frontend.
- **Shadcn/ui** : composants ajoutés via `npx shadcn@latest add` dans `tools/client`.

---

## Historique des décisions

| Date | Décision |
|------|----------|
| 2026-02-21 | Initialisation du projet, scaffold client (Vite+React+Shadcn) + serveur (Express+TS) |
| 2026-02-21 | Règle `rules-doc.md` injectée + INITIAL TRIGGER validé fonctionnel |
| 2026-03-17 | Démarrage de l'application à la demande de l'utilisateur. |
| 2026-12-05 | Préparation de la publication GitHub v1.0.0 (`README.md`, `LICENSE` ISC, `.gitignore` complété, initialisation Git sur `main`). |
