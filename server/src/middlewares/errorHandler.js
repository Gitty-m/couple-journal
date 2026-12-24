import { randomBytes } from 'node:crypto';
import multer from 'multer';
import { ForeignKeyConstraintError, UniqueConstraintError, ValidationError } from 'sequelize';
import { AppError } from '../utils/AppError.js';
import { config } from '../config/index.js';

export function notFound(_req, _res, next) {
  next(AppError.notFound('הכתובת המבוקשת לא קיימת'));
}

/**
 * An unexpected error gets an id, in the answer and in the log, so what someone reports (problem.service.js) can be
 * found there.
 */
export function errorHandler(err, _req, res, _next) {
  let error = err;

  if (err instanceof UniqueConstraintError) {
    error = AppError.conflict('הפריט כבר קיים');
  } else if (err instanceof ForeignKeyConstraintError) {
    // What it belongs to was deleted while the request ran, e.g. an upload that ends after the account was deleted.
    error = AppError.notFound('מה שזה שייך אליו כבר לא קיים');
  } else if (err instanceof ValidationError) {
    error = AppError.badRequest('הנתונים שנשלחו אינם תקינים');
  } else if (err?.type === 'entity.too.large') {
    error = new AppError(413, 'הבקשה גדולה מדי');
  } else if (err?.type === 'entity.parse.failed') {
    error = AppError.badRequest('גוף הבקשה אינו JSON תקין');
  } else if (err instanceof multer.MulterError) {
    error = AppError.badRequest(err.code === 'LIMIT_FILE_SIZE' ? 'הקובץ גדול מדי' : 'העלאת הקובץ נכשלה');
  }

  let id = null;
  if (!(error instanceof AppError)) {
    id = randomBytes(4).toString('hex');
    console.error(`Error ${id}:`, err);
    error = new AppError(500, 'אירעה שגיאה בשרת, נסו שוב מאוחר יותר');
  }

  res.status(error.status).json({
    error: {
      message: error.message,
      ...(id && { id }),
      ...(error.details && { details: error.details }),
      ...(!config.isProduction && error.status === 500 && { stack: err.stack }),
    },
  });
}
