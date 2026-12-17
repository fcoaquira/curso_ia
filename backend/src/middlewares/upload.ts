import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { AppError } from '../utils/errors';

export const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');
export const COMPROBANTES_DIR = path.join(UPLOADS_ROOT, 'comprobantes');

fs.mkdirSync(COMPROBANTES_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/heic': '.heic',
  'image/heif': '.heif',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(COMPROBANTES_DIR, { recursive: true });
    cb(null, COMPROBANTES_DIR);
  },
  filename: (req, file, cb) => {
    const reservaId = req.params.id || '0';
    const extFromName = path.extname(file.originalname || '').toLowerCase();
    const safeExt =
      ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'].includes(extFromName)
        ? extFromName
        : MIME_TO_EXT[file.mimetype] || '.jpg';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `reserva-${reservaId}-${unique}${safeExt}`);
  },
});

export const uploadComprobante = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      cb(
        new AppError(
          400,
          'Formato de imagen no soportado. Subí un archivo JPG, PNG, WEBP o HEIC.',
          'INVALID_FILE_TYPE'
        )
      );
      return;
    }
    cb(null, true);
  },
});
