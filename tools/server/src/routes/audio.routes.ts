import { Router, Request, Response } from 'express';
import { scanDirectory } from '../services/audioService';
import { startMergeJob, getJobStatus } from '../services/mergeService';

const router = Router();

router.post('/scan', async (req: Request, res: Response) => {
    try {
        const { directoryPath } = req.body;
        if (!directoryPath) {
            return res.status(400).json({ success: false, error: 'directoryPath is required' });
        }

        const result = await scanDirectory(directoryPath);
        res.json(result);
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

router.post('/merge', async (req: Request, res: Response) => {
    try {
        const payload = req.body;
        if (!payload.sourceDirectory || !payload.fileIds || !payload.outputOptions) {
            return res.status(400).json({ success: false, error: 'Invalid payload' });
        }

        const jobId = await startMergeJob(payload);
        res.status(202).json({
            success: true,
            jobId,
            message: 'Merge job started.'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

router.get('/status/:jobId', (req: Request, res: Response) => {
    const { jobId } = req.params;
    const status = getJobStatus(jobId as string);

    if (!status) {
        return res.status(404).json({ success: false, error: 'Job not found' });
    }

    res.json(status);
});

export default router;
