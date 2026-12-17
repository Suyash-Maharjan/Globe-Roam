export class HttpError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}
export const badRequest = (message, fields) => new HttpError(400, "VALIDATION", message, fields);
export const unauthorized = (message = "Please log in to continue.") => new HttpError(401, "UNAUTHENTICATED", message);
export const forbidden = (message = "You do not have permission to do that.") => new HttpError(403, "FORBIDDEN", message);
export const notFound = (message = "Not found.") => new HttpError(404, "NOT_FOUND", message);
export const conflict = (code, message) => new HttpError(409, code, message);
