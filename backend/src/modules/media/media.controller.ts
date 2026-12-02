import { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { MediaAsset } from '../../models/index.js';
import { env } from '../../config/env.js';
import { ok } from '../../utils/api.js';
import { AppError } from '../../utils/errors.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { customAlphabet } from 'nanoid';

const nanoid = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 16);

const ALLOWED_MIMES: Record<string, 'image' | 'video' | 'document'> = {
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/webp': 'image',
  'image/gif': 'image',
  'video/mp4': 'video',
  'video/webm': 'video',
  'video/quicktime': 'video',
  'application/pdf': 'document',
};

const MAX_SIZE = 50 * 1024 * 1024; // 50 MB

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.resolve(env.media.localDir);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${nanoid()}${ext}`);
  },
});

function fileFilter(_req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) {
  const kind = ALLOWED_MIMES[file.mimetype];
  if (!kind) {
    return cb(new AppError('INVALID_FILE_TYPE', `Type de fichier non autorisé: ${file.mimetype}`, 400));
  }
  cb(null, true);
}

export const upload = multer({
  storage,
  fileFilter: fileFilter as any,
  limits: { fileSize: MAX_SIZE },
});

/**
 * Upload a single media file and attach it to an event.
 * Returns the media reference object to embed into the event document.
 */
export const uploadMedia = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) throw new AppError('NO_FILE', 'Aucun fichier téléversé', 400);
  if (!req.userId) throw new AppError('UNAUTHORIZED', 'Authentification requise', 401);

  const file = req.file;
  const kind = ALLOWED_MIMES[file.mimetype]!;
  const url = `${env.media.baseUrl}/${file.filename}`;
  const eventId = req.params.id;

  const asset = await MediaAsset.create({
    fileId: file.filename,
    name: file.originalname,
    mime: file.mimetype,
    kind,
    size: file.size,
    url,
    storage: env.media.storage,
    uploadedBy: req.userId,
    ownerId: eventId ? new (require('mongoose').Types.ObjectId)(eventId) : undefined,
    ownerType: eventId ? 'Event' : undefined,
    isPublic: true,
  });

  ok(res, {
    id: asset._id.toString(),
    assetId: asset._id.toString(),
    url,
    name: asset.name,
    mime: asset.mime,
    kind: asset.kind,
    size: asset.size,
  }, 201);
});

/**
 * Remove a media asset (and its file when local).
 */
export const deleteMedia = asyncHandler(async (req: Request, res: Response) => {
  const asset = await MediaAsset.findById(req.params.id);
  if (!asset) throw new AppError('NOT_FOUND', 'Média introuvable', 404);

  if (asset.storage === 'local') {
    const filePath = path.resolve(env.media.localDir, asset.fileId);
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {
      /* ignore */
    }
  }
  await asset.deleteOne();
  ok(res, { message: 'Média supprimé' });
});
