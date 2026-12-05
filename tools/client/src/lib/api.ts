import axios from 'axios';
import type { ScanResult, MergePayload, JobStatus } from '../types';

const API_BASE = 'http://localhost:3001/api';

export const checkSystemStatus = async () => {
    const { data } = await axios.get(`${API_BASE}/system/status`);
    return data;
};

export const openFolder = async (folderPath: string): Promise<{ success: boolean }> => {
    const { data } = await axios.post(`${API_BASE}/system/open-folder`, { folderPath });
    return data;
};

export const selectFolder = async (): Promise<{ success: boolean, path?: string }> => {
    const { data } = await axios.post(`${API_BASE}/system/select-folder`);
    return data;
};

export const scanAudioDirectory = async (directoryPath: string): Promise<ScanResult> => {
    const { data } = await axios.post(`${API_BASE}/audio/scan`, { directoryPath });
    return data;
};

export const startMerge = async (payload: MergePayload): Promise<{ success: boolean; jobId: string }> => {
    const { data } = await axios.post(`${API_BASE}/audio/merge`, payload);
    return data;
};

export const getMergeStatus = async (jobId: string): Promise<JobStatus> => {
    const { data } = await axios.get(`${API_BASE}/audio/status/${jobId}`);
    return data;
};
