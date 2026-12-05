import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { checkFFmpeg } from "./services/audioService";
import audioRoutes from "./routes/audio.routes";
import { exec } from "child_process";
import os from "os";

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

app.use(cors({ origin: ["http://localhost:5173", "http://127.0.0.1:5173"] }));
app.use(express.json());

app.get("/api/system/status", async (req, res) => {
  const isFfmpegHere = await checkFFmpeg();
  res.json({
    status: "online",
    ffmpegAvailable: isFfmpegHere,
    version: "1.0.0"
  });
});

app.post("/api/system/select-folder", (req, res) => {
  if (os.platform() !== 'win32') {
    return res.status(500).json({ error: "Fonction uniquement disponible sous Windows." });
  }

  // Utilisation d'un hack avec OpenFileDialog pour afficher le sélecteur moderne de Windows
  const psScript = `
    Add-Type -AssemblyName System.windows.forms
    $f = New-Object System.Windows.Forms.OpenFileDialog
    $f.Title = "Sélectionnez le dossier contenant vos fichiers audios"
    $f.ValidateNames = $false
    $f.CheckFileExists = $false
    $f.CheckPathExists = $true
    $f.FileName = "Sélection d'un dossier"
    $res = $f.ShowDialog((New-Object System.Windows.Forms.Form -Property @{TopMost=$true}))
    if ($res -eq "OK") { Split-Path $f.FileName }
  `;

  exec(`powershell -NoProfile -Command "${psScript.replace(/\n/g, ';').replace(/"/g, '\\"')}"`, (err, stdout) => {
    if (err) {
      console.error("Erreur sélection dossier:", err);
      return res.status(500).json({ error: "Impossible d'ouvrir le sélecteur de dossier." });
    }
    const selectedPath = stdout.trim();
    res.json({ success: true, path: selectedPath });
  });
});

app.post("/api/system/open-folder", (req, res) => {
  const { folderPath } = req.body;
  if (!folderPath) return res.status(400).json({ error: "folderPath is required" });

  let command = "";
  if (os.platform() === 'win32') {
    command = `explorer "${folderPath}"`;
  } else if (os.platform() === 'darwin') {
    command = `open "${folderPath}"`;
  } else {
    command = `xdg-open "${folderPath}"`;
  }

  exec(command, (err) => {
    if (err) {
      // Sous Windows, explorer.exe renvoie souvent un code 1 même s'il s'ouvre correctement.
      // On log l'erreur mais on ne bloque pas le frontend.
      console.warn("Info ouverture dossier (souvent ignorée sous Windows):", err.message);
    }
    res.json({ success: true });
  });
});

app.use("/api/audio", audioRoutes);

app.listen(port, () => {
  console.log(`Backend server running on port ${port}`);
});
