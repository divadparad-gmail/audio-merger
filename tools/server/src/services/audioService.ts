import fs from 'fs';
import path from 'path';
import ffmpeg from 'fluent-ffmpeg';
import { FileInfo, ScanResult } from '../shared/types';
import * as mm from 'music-metadata';

// Options de base de fluent-ffmpeg
// ffmpeg.setFfmpegPath('ffmpeg'); // winget l'a mis dans le path, on s'y fie.

export const checkFFmpeg = (): Promise<boolean> => {
    return new Promise((resolve) => {
        ffmpeg.getAvailableCodecs((err) => {
            resolve(!err);
        });
    });
};

export const scanDirectory = async (directory: string): Promise<ScanResult> => {
    if (!fs.existsSync(directory)) {
        throw new Error('Directory not found');
    }

    const files = fs.readdirSync(directory);
    const mp3Files = files.filter(file => file.toLowerCase().endsWith('.mp3'));

    const fileInfos: FileInfo[] = [];
    let totalDuration = 0;

    for (const filename of mp3Files) {
        const filePath = path.join(directory, filename);
        const stats = fs.statSync(filePath);

        // Obtenir la durée réelle !
        let durationSeconds = 0;
        try {
            const metadata = await mm.parseFile(filePath);
            durationSeconds = Math.round(metadata.format.duration || 0);
        } catch (err) {
            console.warn(`Could not parse metadata for ${filename}`);
        }

        fileInfos.push({
            id: Buffer.from(filename).toString('base64').substring(0, 10), // fake simple ID
            filename,
            sizeBytes: stats.size,
            durationSeconds
        });
        totalDuration += durationSeconds;
    }

    return {
        success: true,
        directory,
        files: fileInfos.sort((a, b) => a.filename.localeCompare(b.filename)),
        totalFiles: mp3Files.length,
        totalDurationSeconds: totalDuration
    };
};
