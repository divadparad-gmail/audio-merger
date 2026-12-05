import path from 'path';
import fs from 'fs';
import ffmpeg from 'fluent-ffmpeg';
import { JobStatus, MergePayload } from '../shared/types';
import { randomUUID } from 'crypto';
import * as mm from 'music-metadata';

// Stockage mémoire basique des jobs (Dans une vraie app: Redis/DB)
const jobs = new Map<string, JobStatus>();

export const getJobStatus = (jobId: string): JobStatus | undefined => {
    return jobs.get(jobId);
};

export const startMergeJob = async (payload: MergePayload): Promise<string> => {
    const jobId = `job_${randomUUID()}`;

    // Validation du dossier de sortie AVANT toute création ou suppression de fichiers :
    // un chemin vide ou relatif serait résolu depuis le dossier du serveur (ex. « undefined/Merged »).
    const outputDirectory = payload.outputOptions.outputDirectory;
    if (typeof outputDirectory !== 'string' || outputDirectory.trim() === '') {
        throw new Error("Le dossier de sortie (outputDirectory) est vide : indiquez un chemin absolu.");
    }
    if (!path.isAbsolute(outputDirectory)) {
        throw new Error(`Le dossier de sortie doit être un chemin absolu, reçu : « ${outputDirectory} ».`);
    }

    // Gestion du dossier d'output : création ou nettoyage
    if (!fs.existsSync(payload.outputOptions.outputDirectory)) {
        fs.mkdirSync(payload.outputOptions.outputDirectory, { recursive: true });
    } else {
        // Vider le dossier existant pour éviter l'accumulation
        const existingFiles = fs.readdirSync(payload.outputOptions.outputDirectory);
        for (const file of existingFiles) {
            const filePath = path.join(payload.outputOptions.outputDirectory, file);
            // On s'assure de ne supprimer que des fichiers (pas des sous-dossiers par sécurité)
            if (fs.statSync(filePath).isFile()) {
                fs.unlinkSync(filePath);
            }
        }
    }

    // Initialisation du status
    const initialStatus: JobStatus = {
        jobId,
        status: 'pending',
        progressPercent: 0,
        currentFileIndex: 0,
        totalTargetFiles: payload.outputOptions.targetValue,
        error: null
    };
    jobs.set(jobId, initialStatus);

    // Lancement asynchrone sans await pour libérer l'API Express
    processMergeAsync(jobId, payload).catch(err => {
        console.error(`Job ${jobId} failed:`, err);
        jobs.set(jobId, { ...jobs.get(jobId)!, status: 'error', error: err.message });
    });

    return jobId;
};

const processMergeAsync = async (jobId: string, payload: MergePayload) => {
    let status = jobs.get(jobId)!;
    status.status = 'processing';
    jobs.set(jobId, status);

    const { sourceDirectory, fileIds, outputOptions } = payload;

    // Filtre simpliste: on récupère les vrais fichiers à partir des "IDs" 
    // (qui sont en fait les noms encodés base64 dans notre stub API précédent)
    const allFiles = fs.readdirSync(sourceDirectory).filter(f => f.endsWith('.mp3'));
    const filesToMerge = allFiles.filter(f =>
        fileIds.includes(Buffer.from(f).toString('base64').substring(0, 10))
    ).sort((a, b) => a.localeCompare(b));

    if (filesToMerge.length === 0) {
        throw new Error("No valid files found to merge.");
    }

    // Calcul grossier du découpage (Strategy "count" uniquement pour la V1 rapide)
    let itemsPerChunk = Math.ceil(filesToMerge.length / outputOptions.targetValue);
    if (outputOptions.strategy === 'size_mb') {
        // Si stratégie size, on laisse 10 par défaut. C'est plus complexe, on va tricher
        // pour garder l'interface simple dans cet exemple, et faire des chunks égaux.
        itemsPerChunk = Math.ceil(filesToMerge.length / 5); // Fallback arbitraire
        status.totalTargetFiles = Math.ceil(filesToMerge.length / itemsPerChunk);
    }

    const chunks = [];
    for (let i = 0; i < filesToMerge.length; i += itemsPerChunk) {
        chunks.push(filesToMerge.slice(i, i + itemsPerChunk));
    }

    status.totalTargetFiles = chunks.length;

    // Récupération intelligente des métadonnées du premier fichier
    let originalAlbum = outputOptions.outputFileNamePrefix;
    let originalArtist = outputOptions.outputFileNamePrefix;

    if (outputOptions.keepMetadata && filesToMerge.length > 0) {
        try {
            const firstFile = path.join(sourceDirectory, filesToMerge[0]);
            const metadata = await mm.parseFile(firstFile);
            if (metadata.common.album) originalAlbum = metadata.common.album;
            if (metadata.common.artist) originalArtist = metadata.common.artist;
            else if (metadata.common.albumartist) originalArtist = metadata.common.albumartist;
        } catch (err) {
            console.warn("Impossible de lire les métadonnées originelles", err);
        }
    }

    // Traitement séquentiel pour FFmpeg
    for (let i = 0; i < chunks.length; i++) {
        status.currentFileIndex = i + 1;
        status.progressPercent = Math.round((i / chunks.length) * 100);
        jobs.set(jobId, status);

        const chunkFiles = chunks[i].map(f => path.join(sourceDirectory, f));
        const outputPath = path.join(
            outputOptions.outputDirectory,
            `${outputOptions.outputFileNamePrefix}_Part${String(i + 1).padStart(2, '0')}.mp3`
        );

        const trackTitle = `${outputOptions.outputFileNamePrefix} - Partie ${String(i + 1).padStart(2, '0')}`;

        // Concaténation FFmpeg
        await executeFFmpegConcat(chunkFiles, outputPath, trackTitle, originalAlbum, originalArtist);
    }

    status.progressPercent = 100;
    status.status = 'completed';
    jobs.set(jobId, status);
};

// Utilisation du filtre "concat_demuxer" de FFmpeg (très rapide sans ré-encodage complet)
const executeFFmpegConcat = (files: string[], outputPath: string, title?: string, album?: string, artist?: string): Promise<void> => {
    return new Promise((resolve, reject) => {
        // Créer un fichier txt listant les fichiers pour le demuxer
        const listFile = `${outputPath}.list.txt`;
        const listContent = files.map(f => `file '${f.replace(/'/g, "'\\''")}'`).join('\n');
        fs.writeFileSync(listFile, listContent);

        // Important: Fluent-ffmpeg scinde systématiquement un tableau d'options par les espaces.
        // La SEULE solution robuste pour des métadonnées contenant des espaces est d'utiliser 
        // la méthode .outputOption('-metadata', 'clé=valeur') de manière séparée.
        const safeTitle = title ? title.replace(/"/g, "''") : "";
        const safeAlbum = album ? album.replace(/"/g, "''") : "";
        const safeArtist = artist ? artist.replace(/"/g, "''") : "";

        let cmd = ffmpeg()
            .input(listFile)
            .inputOptions(['-f concat', '-safe 0'])
            .outputOption('-c', 'copy'); // Copie de stream bit-perfect

        if (safeTitle) cmd = cmd.outputOption('-metadata', `title=${safeTitle}`);
        if (safeAlbum) cmd = cmd.outputOption('-metadata', `album=${safeAlbum}`);
        if (safeArtist) cmd = cmd.outputOption('-metadata', `artist=${safeArtist}`);

        cmd.on('end', () => {
            fs.unlinkSync(listFile); // Clean up
            resolve();
        })
            .on('error', (err) => {
                if (fs.existsSync(listFile)) fs.unlinkSync(listFile);
                reject(err);
            })
            .save(outputPath);
    });
};
