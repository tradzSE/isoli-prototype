import { Router } from 'express';
import multer from 'multer';
import { uploadReportPhotoController } from '../controllers/upload.controller';
import { requireAuth } from '../middleware/auth';
import { MAX_REPORT_PHOTO_BYTES } from '../services/storage.service';
import { asyncHandler } from '../utils/errors';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_REPORT_PHOTO_BYTES,
    files: 1,
  },
});

export const uploadRouter = Router();

uploadRouter.post(
  '/report-photo',
  requireAuth,
  upload.single('photo'),
  asyncHandler(uploadReportPhotoController)
);
