export interface FileInfo {
    id: string;
    filename: string;
    sizeBytes: number;
    durationSeconds: number;
}

export interface ScanResult {
    success: boolean;
    directory: string;
    files: FileInfo[];
    totalFiles: number;
    totalDurationSeconds: number;
}

export interface MergeOptions {
    strategy: 'count' | 'size_mb';
    targetValue: number;
    keepMetadata: boolean;
    outputDirectory: string;
    outputFileNamePrefix: string;
}

export interface MergePayload {
    sourceDirectory: string;
    fileIds: string[];
    outputOptions: MergeOptions;
}

export interface JobStatus {
    jobId: string;
    status: 'pending' | 'processing' | 'completed' | 'error';
    progressPercent: number;
    currentFileIndex?: number;
    totalTargetFiles?: number;
    error?: string | null;
}
