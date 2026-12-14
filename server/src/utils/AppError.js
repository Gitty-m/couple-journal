/** An expected, client-facing error. Anything else is treated as a 500. */
export class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.details = details;
  }

  static badRequest(message = 'הבקשה אינה תקינה', details) {
    return new AppError(400, message, details);
  }

  static unauthorized(message = 'יש להתחבר מחדש') {
    return new AppError(401, message);
  }

  static forbidden(message = 'אין הרשאה לפעולה הזו') {
    return new AppError(403, message);
  }

  static notFound(message = 'הפריט לא נמצא', details) {
    return new AppError(404, message, details);
  }

  /** It was here once, and isn't any more. */
  static gone(message, details) {
    return new AppError(410, message, details);
  }

  static conflict(message, details) {
    return new AppError(409, message, details);
  }

  static unavailable(message) {
    return new AppError(503, message);
  }
}
