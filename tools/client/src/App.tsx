import { useState, useEffect } from 'react';
import { scanAudioDirectory, startMerge, getMergeStatus, checkSystemStatus, openFolder, selectFolder } from './lib/api';
import type { FileInfo, JobStatus, MergeOptions } from './types';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from './components/ui/card';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Checkbox } from './components/ui/checkbox';
import { ScrollArea } from './components/ui/scroll-area';
import { Badge } from './components/ui/badge';
import { Music, FolderOpen, Loader2, Play, Settings2, CheckCircle2, ExternalLink } from 'lucide-react';
import { Toaster } from './components/ui/toaster';
import { useToast } from './hooks/use-toast';

const formatBytes = (bytes: number) => {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

const formatDuration = (seconds?: number) => {
  if (seconds === undefined || isNaN(seconds)) return '??:??';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

// Assemble un chemin en réutilisant le séparateur du dossier de base (\ sous Windows, / sinon),
// sans doubler le séparateur si le dossier de base se termine déjà par l'un d'eux.
function joinPath(base: string, child: string): string {
  const separator = base.includes('\\') ? '\\' : '/';
  return base.replace(/[\\/]+$/, '') + separator + child;
}

function App() {
  const { toast } = useToast();
  const [systemOk, setSystemOk] = useState<boolean>(true);
  const [directoryPath, setDirectoryPath] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);

  const [options, setOptions] = useState<MergeOptions>({
    strategy: 'count',
    targetValue: 2,
    keepMetadata: true,
    outputDirectory: '',
    outputFileNamePrefix: 'MergedAudio'
  });

  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);

  // Vérification FFmpeg au démarrage
  useEffect(() => {
    checkSystemStatus().then(res => {
      if (!res.ffmpegAvailable) {
        setSystemOk(false);
        toast({
          title: "FFmpeg est introuvable !",
          description: "Le moteur audio n'est pas installé sur le serveur.",
          variant: "destructive"
        });
      }
    }).catch(() => setSystemOk(false));
  }, [toast]);

  // Polling du statut du job
  useEffect(() => {
    if (!activeJobId) return;

    const interval = setInterval(async () => {
      try {
        const status = await getMergeStatus(activeJobId);
        setJobStatus(status);

        if (status.status === 'completed' || status.status === 'error') {
          clearInterval(interval);
          setActiveJobId(null);

          toast({
            title: status.status === 'completed' ? "Fusion terminée !" : "Erreur de fusion",
            description: status.status === 'completed' ? `Les pistes ont été fusionnées avec succès.` : status.error,
            variant: status.status === 'completed' ? 'default' : 'destructive'
          });
        }
      } catch (err) {
        console.error(err);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeJobId, toast]);

  const handleScan = async () => {
    if (!directoryPath) return;
    setIsScanning(true);
    try {
      const res = await scanAudioDirectory(directoryPath);
      setFiles(res.files);
      // Sélectionner tout par défaut
      setSelectedFileIds(res.files.map((f: FileInfo) => f.id));
      const sourceDirectory = res.directory ?? directoryPath;
      setOptions((prev: MergeOptions) => ({ ...prev, outputDirectory: joinPath(sourceDirectory, 'Merged') }));
    } catch (error: any) {
      toast({
        title: "Erreur de scan",
        description: error.response?.data?.error || "Impossible de lire le dossier.",
        variant: "destructive"
      });
    } finally {
      setIsScanning(false);
    }
  };

  const toggleFileSelection = (fileId: string) => {
    setSelectedFileIds(prev =>
      prev.includes(fileId) ? prev.filter(id => id !== fileId) : [...prev, fileId]
    );
  };

  const handleStartMerge = async () => {
    if (selectedFileIds.length === 0) return;
    try {
      const res = await startMerge({
        sourceDirectory: directoryPath,
        fileIds: selectedFileIds,
        outputOptions: options
      });
      setActiveJobId(res.jobId);
    } catch (error: any) {
      toast({
        title: "Démarrage impossible",
        description: error.response?.data?.error || "Erreur grave.",
        variant: "destructive"
      });
    }
  };

  const handleOpenFolder = async (path: string) => {
    try {
      await openFolder(path);
    } catch (e) {
      toast({
        title: "Erreur Système",
        description: "Impossible d'ouvrir l'explorateur sur ce dossier.",
        variant: "destructive"
      });
    }
  };

  const handleSelectFolder = async () => {
    try {
      const res = await selectFolder();
      if (res.success && res.path) {
        setDirectoryPath(res.path);
      }
    } catch (e) {
      toast({
        title: "Erreur Système",
        description: "Impossible d'ouvrir le sélecteur de dossier.",
        variant: "destructive"
      });
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-50 p-8 font-sans">
      <div className="max-w-4xl mx-auto space-y-8">

        <header className="flex items-center justify-between border-b border-neutral-800 pb-6">
          <div className="flex items-center space-x-4">
            <div className="bg-neutral-800 p-3 rounded-xl shadow-inner border border-neutral-700">
              <Music className="w-8 h-8 text-indigo-400" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-neutral-100">Audio Merger</h1>
              <p className="text-neutral-400 font-medium">Réarrangez vos fichiers MP3 avec célérité et élégance.</p>
            </div>
          </div>
          {!systemOk && (
            <Badge variant="destructive" className="animate-pulse">FFmpeg Offline</Badge>
          )}
        </header>

        <main className="grid grid-cols-1 md:grid-cols-12 gap-6">

          {/* Section Scan & Fichiers */}
          <div className="md:col-span-7 space-y-6">
            <Card className="bg-neutral-900 border-neutral-800 shadow-2xl">
              <CardHeader>
                <CardTitle className="flex items-center text-lg">
                  <FolderOpen className="w-5 h-5 mr-2 text-neutral-400" />
                  Dossier Source
                </CardTitle>
                <CardDescription>Indiquez le chemin contenant les fichiers MP3 à fusionner.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    className="bg-neutral-800 hover:bg-neutral-700 text-neutral-200 px-3"
                    onClick={handleSelectFolder}
                    disabled={activeJobId !== null || isScanning}
                    title="Parcourir..."
                  >
                    <FolderOpen className="w-5 h-5" />
                  </Button>
                  <Input
                    placeholder="Chemin du dossier contenant les fichiers audio"
                    className="bg-neutral-950 border-neutral-800 focus-visible:ring-indigo-500"
                    value={directoryPath}
                    onChange={(e) => setDirectoryPath(e.target.value)}
                  />
                  <Button onClick={handleScan} disabled={!directoryPath || isScanning || activeJobId !== null} className="bg-indigo-600 hover:bg-indigo-500">
                    {isScanning ? <Loader2 className="w-4 h-4 animate-spin" /> : "Scanner"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {files.length > 0 && (
              <Card className="bg-neutral-900 border-neutral-800 shadow-xl overflow-hidden">
                <CardHeader className="bg-neutral-950/50 pb-4 border-b border-neutral-800">
                  <div className="flex justify-between items-center">
                    <CardTitle className="text-sm font-semibold">Pistes détectées ({files.length})</CardTitle>
                    <Badge variant="secondary" className="bg-neutral-800 text-neutral-300">
                      {selectedFileIds.length} sélectionné(s)
                    </Badge>
                  </div>
                </CardHeader>
                <ScrollArea className="h-[400px]">
                  <div className="p-4 space-y-2">
                    {files.map(file => (
                      <div
                        key={file.id}
                        className={`flex items-center justify-between p-3 rounded-lg border transition-all ${selectedFileIds.includes(file.id) ? 'bg-indigo-950/20 border-indigo-500/50' : 'bg-neutral-950/50 border-neutral-800/50 hover:bg-neutral-800'}`}
                      >
                        <div className="flex items-center space-x-3 overflow-hidden">
                          <Checkbox
                            checked={selectedFileIds.includes(file.id)}
                            onCheckedChange={() => toggleFileSelection(file.id)}
                            className="border-neutral-600 data-[state=checked]:bg-indigo-500"
                          />
                          <div className="truncate">
                            <p className="text-sm font-medium text-neutral-200 truncate">{file.filename}</p>
                            <p className="text-xs text-neutral-500">{formatBytes(file.sizeBytes)} • {formatDuration(file.durationSeconds)}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </Card>
            )}
          </div>

          {/* Section Options & Action */}
          <div className="md:col-span-5 space-y-6">
            <Card className="bg-neutral-900 border-neutral-800 shadow-2xl">
              <CardHeader>
                <CardTitle className="flex items-center text-lg">
                  <Settings2 className="w-5 h-5 mr-2 text-neutral-400" />
                  Paramètres de Fusion
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">

                <div className="space-y-3">
                  <Label className="text-neutral-400">Stratégie de découpage</Label>
                  <Select
                    disabled={activeJobId !== null}
                    value={options.strategy}
                    onValueChange={(val: any) => setOptions({ ...options, strategy: val })}
                  >
                    <SelectTrigger className="bg-neutral-950 border-neutral-800">
                      <SelectValue placeholder="Choisir une stratégie" />
                    </SelectTrigger>
                    <SelectContent className="bg-neutral-900 border-neutral-800 text-neutral-100">
                      <SelectItem value="count">Nombre final de fichiers (Ex: 2 parties)</SelectItem>
                      <SelectItem value="size_mb">Taille maximale par fichier (MB)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-3">
                  <Label className="text-neutral-400">Valeur cible ({options.strategy === 'count' ? 'Fichiers' : 'Mégaoctets'})</Label>
                  <Input
                    type="number"
                    className="bg-neutral-950 border-neutral-800"
                    value={options.targetValue}
                    onChange={(e) => setOptions({ ...options, targetValue: parseInt(e.target.value) || 1 })}
                    disabled={activeJobId !== null}
                    min={1}
                  />
                </div>

                <div className="space-y-3">
                  <Label className="text-neutral-400">Préfixe des fichiers créés</Label>
                  <Input
                    className="bg-neutral-950 border-neutral-800"
                    value={options.outputFileNamePrefix}
                    onChange={(e) => setOptions({ ...options, outputFileNamePrefix: e.target.value })}
                    disabled={activeJobId !== null}
                  />
                </div>

                <div className="flex items-center space-x-2 pt-2">
                  <Checkbox
                    id="meta"
                    className="border-neutral-600 data-[state=checked]:bg-indigo-500"
                    checked={options.keepMetadata}
                    onCheckedChange={(checked) => setOptions({ ...options, keepMetadata: !!checked })}
                    disabled={activeJobId !== null}
                  />
                  <Label htmlFor="meta" className="text-sm font-normal text-neutral-300">
                    Conserver les métadonnées (ID3 tags)
                  </Label>
                </div>
              </CardContent>
              <CardFooter className="pt-2">
                <Button
                  onClick={handleStartMerge}
                  disabled={selectedFileIds.length === 0 || activeJobId !== null || !systemOk}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-lg shadow-indigo-900/20"
                >
                  {activeJobId ? "Fusion en cours..." : <><Play className="w-4 h-4 mr-2" /> Démarrer la Fusion</>}
                </Button>
              </CardFooter>
            </Card>

            {/* Progression */}
            {(activeJobId || jobStatus) && (
              <Card className="bg-neutral-900 border-indigo-900/50 shadow-2xl overflow-hidden relative">
                <div className="absolute top-0 left-0 w-full h-1 bg-neutral-800">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300"
                    style={{ width: `${jobStatus?.progressPercent || 0}%` }}
                  />
                </div>
                <CardContent className="pt-6 space-y-4">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-neutral-300 font-medium">
                      {jobStatus?.status === 'completed' ? 'Opération terminée' : `Traitement: Partie ${jobStatus?.currentFileIndex || 1} sur ${jobStatus?.totalTargetFiles || '?'}`}
                    </span>
                    <span className="text-indigo-400 font-bold">{jobStatus?.progressPercent || 0}%</span>
                  </div>
                  {jobStatus?.status === 'completed' && (
                    <div className="flex flex-col mt-4 space-y-3">
                      <div className="flex items-center text-green-400 text-sm font-medium">
                        <CheckCircle2 className="w-4 h-4 mr-2" /> Fichiers prêts dans : {options.outputDirectory}
                      </div>
                      <Button
                        onClick={() => handleOpenFolder(options.outputDirectory)}
                        variant="outline"
                        size="sm"
                        className="w-fit border-neutral-700 hover:text-white hover:bg-neutral-800 bg-neutral-950"
                      >
                        <ExternalLink className="w-4 h-4 mr-2" />
                        Ouvrir le dossier de destination
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </main>
      </div>
      <Toaster />
    </div>
  );
}

export default App;
