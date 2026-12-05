# Audio Merger

<div align="center">

[![GitHub Release](https://img.shields.io/github/v/release/divadparad-gmail/audio-merger?color=7c3aed&style=for-the-badge&logo=github)](https://github.com/divadparad-gmail/audio-merger/releases)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Express](https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![FFmpeg](https://img.shields.io/badge/FFmpeg-Required-007808?style=for-the-badge&logo=ffmpeg&logoColor=white)](https://ffmpeg.org/)
[![License: ISC](https://img.shields.io/badge/License-ISC-emerald?style=for-the-badge)](#licence)

<p align="center">
  <strong>Application web locale de fusion de fichiers MP3 par lots sans ré-encodage, propulsée par FFmpeg, React et Express.</strong>
</p>

[ [Voir les Releases (v1.0.0)](https://github.com/divadparad-gmail/audio-merger/releases/latest) ] •
[ [Signaler un problème](https://github.com/divadparad-gmail/audio-merger/issues) ] •
[ [Installation & Démarrage](#installation--démarrage) ]

</div>

---

## ✨ Points Forts & Fonctionnalités

- **Fusion bit-perfect sans ré-encodage** : Utilise le demuxer `concat` de FFmpeg avec copie directe de flux (`-c copy`) pour fusionner rapidement vos pistes MP3 sans perte de qualité.
- **Analyse automatique des dossiers** : Scanne les fichiers `.mp3` d'un dossier, calcule la taille et la durée réelle de chaque piste via `music-metadata`, et permet une sélection granulaire.
- **Découpage en lots configurables** : Choisissez le nombre de fichiers consolidés à produire, le préfixe de nommage (`*_Part01.mp3`, `*_Part02.mp3`, …) et le dossier de destination.
- **Conservation des métadonnées ID3** : Reprend l'album et l'artiste depuis la première piste source et génère automatiquement un titre numéroté par partie.
- **Traitement asynchrone avec suivi en temps réel** : Exécution en arrière-plan sur le serveur Express avec suivi de progression dans l'interface React.
- **Intégration Windows pratique** : Sélecteur de dossier natif, ouverture directe du dossier de sortie dans l'explorateur et lanceurs en un clic (`START.bat` / `STOP.bat`).

---

## 🏛️ Architecture

```text
audio-merger/
├── package.json              # Orchestration racine (concurrently)
├── START.bat / start.ps1     # Démarrage rapide Windows (backend + frontend + navigateur)
├── STOP.bat / stop.ps1       # Arrêt propre des processus serveurs via .pids
└── tools/
    ├── client/               # Interface React 19 + TypeScript + Vite + Tailwind / shadcn/ui
    │   └── src/
    │       ├── App.tsx       # Interface principale et pilotage des jobs
    │       ├── lib/api.ts    # Client HTTP Axios vers l'API locale
    │       └── types.ts      # Types TypeScript partagés
    └── server/               # API Express 5 + TypeScript + fluent-ffmpeg
        ├── .env.example      # Modèle de configuration du port serveur
        └── src/
            ├── index.ts      # Serveur Express, CORS et routes système
            ├── routes/       # audio.routes.ts (/api/audio/*)
            └── services/     # audioService.ts (scan) et mergeService.ts (fusion FFmpeg)
```

---

## ⚙️ Prérequis

- **Node.js** (v18 ou supérieur recommandé) et **npm**
- **FFmpeg** installé et accessible dans le `PATH` système (vérifié automatiquement par le serveur au démarrage)
- **Windows** recommandé pour le sélecteur de dossier natif (`/api/system/select-folder`) et les scripts `START.bat` / `STOP.bat` (sur macOS/Linux, le chemin du dossier peut être saisi manuellement)

---

## ⚡ Installation & Démarrage

### 1. Cloner le dépôt et installer les dépendances

```bash
git clone https://github.com/divadparad-gmail/audio-merger.git
cd audio-merger

npm install
npm --prefix tools/server install
npm --prefix tools/client install
```

### 2. Configuration optionnelle du serveur

Par défaut, le backend écoute sur le port `3001` et le frontend sur le port `5173`. Pour personnaliser le port backend :

```bash
cp tools/server/.env.example tools/server/.env
# Puis définir PORT=3001 dans tools/server/.env
```

### 3. Lancer l'application

**Depuis le terminal (multiplateforme) :**

```bash
npm start
```

Ouvrez ensuite `http://localhost:5173` dans votre navigateur.

**Sous Windows (un clic) :**

- Double-cliquez sur `START.bat` pour démarrer le backend (`3001`), le frontend (`5173`) et ouvrir le navigateur.
- Double-cliquez sur `STOP.bat` pour arrêter proprement les serveurs.

---

## 🔌 API Backend

| Route | Méthode | Description |
| :--- | :--- | :--- |
| `/api/system/status` | `GET` | Vérifie l'état du serveur et la disponibilité de FFmpeg |
| `/api/system/select-folder` | `POST` | Ouvre le sélecteur de dossier Windows (PowerShell) |
| `/api/system/open-folder` | `POST` | Ouvre un dossier dans l'explorateur système |
| `/api/audio/scan` | `POST` | Scanne un dossier local et retourne la liste des fichiers MP3 et leurs durées |
| `/api/audio/merge` | `POST` | Lance un job asynchrone de fusion MP3 et retourne son `jobId` |
| `/api/audio/status/:jobId` | `GET` | Retourne l'état et le pourcentage d'avancement d'un job de fusion |

---

## 📜 Licence

Ce projet est distribué sous licence **ISC** (voir `package.json`).