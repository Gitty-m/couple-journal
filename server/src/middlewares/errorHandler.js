import multer from 'multer';
import { UniqueConstraintError, ValidationError } from 'sequelize';
import { AppError } from '../utils/AppError.js';
import { config } from '../config/index.js';

export function notFound(_req, _res, next) {
  next(AppError.notFound('הכתובת המבוקשת לא קיימת'));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  let error = err;

  if (err instanceof UniqueConstraintError) {
    error = AppError.conflict('הפריט כבר קיים');
  } else if (err instanceof ValidationError) {
    error = AppError.badRequest('הנתונים שנשלחו אינם תקינים');
  } else if (err?.type === 'entity.parse.failed') {
    error = AppError.badRequest('גוף הבקשה אינו JSON תקין');
  } else if (err instanceof multer.MulterError) {
    error = AppError.badRequest(err.code === 'LIMIT_FILE_SIZE' ? 'הקובץ גדול מדי' : 'העלאת הקובץ נכשלה');
  }

  if (!(error instanceof AppError)) {
    console.error(err);
    error = new AppError(500, 'אירעה שגיאה בשרת, נסו שוב מאוחר יותר');
  }

  res.status(error.status).json({
    error: {
      message: error.message,
      ...(error.details && { details: error.details }),
      ...(!config.isProduction && error.status === 500 && { stack: err.stack }),
    },
  });
}
