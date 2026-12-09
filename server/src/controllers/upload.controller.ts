import type { Request, Response } from 'express';
import { AppError } from '../utils/errors';
import { storageService } from '../services/storage.service';

export async function uploadReportPhotoController(req: Request, res: Response): Promise<void> {
  if (!req.file) {
    throw new AppError(400, 'FILE_REQUIRED', 'Please attach an image file');
  }

  const result = await storageService.save(req.file.buffer, req.file.mimetype);
  res.status(201).json(result);
}
