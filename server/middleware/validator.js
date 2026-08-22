import { isValidPositiveInt, parseBoundedInt, sanitizeString, sanitizeSearchQuery } from '../utils/sanitizer.js';

/**
 * Middleware factory to validate that specified route parameters are positive integers.
 * @param {Array<string>} paramNames - e.g. ['id'] or ['bookId']
 */
export const validateIdParam = (paramNames = ['id']) => {
  return (req, res, next) => {
    for (const name of paramNames) {
      const val = req.params[name];
      if (val !== undefined && !isValidPositiveInt(val, 1)) {
        return res.status(400).json({
          error: 'Validation Error',
          message: `Invalid parameter '${name}'. Must be a positive integer.`
        });
      }
    }
    next();
  };
};

/**
 * Middleware to strictly validate and bound pagination query parameters (page, limit).
 */
export const validatePagination = (defaultLimit = 6, maxLimit = 100) => {
  return (req, res, next) => {
    // If page query param is passed, validate it
    if (req.query.page !== undefined && !isValidPositiveInt(req.query.page, 1)) {
      return res.status(400).json({
        error: 'Validation Error',
        message: "Invalid 'page' parameter. Must be a positive integer."
      });
    }

    // If limit query param is passed, validate it
    if (req.query.limit !== undefined && !isValidPositiveInt(req.query.limit, 1, maxLimit)) {
      return res.status(400).json({
        error: 'Validation Error',
        message: `Invalid 'limit' parameter. Must be an integer between 1 and ${maxLimit}.`
      });
    }

    // Attach sanitized, bounded numeric values to req.pagination
    const page = parseBoundedInt(req.query.page, 1, 1, 10000);
    const limit = parseBoundedInt(req.query.limit, defaultLimit, 1, maxLimit);
    const offset = (page - 1) * limit;

    req.pagination = { page, limit, offset };

    // Also sanitize search query if present
    if (req.query.search !== undefined) {
      req.query.search = sanitizeSearchQuery(req.query.search, 100);
    }

    next();
  };
};

/**
 * Middleware to sanitize all string fields in request body.
 */
export const sanitizeRequestBody = (req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    for (const key of Object.keys(req.body)) {
      if (typeof req.body[key] === 'string') {
        // For password fields, only trim or preserve exact characters without HTML stripping
        if (key.toLowerCase().includes('password')) {
          req.body[key] = req.body[key].trim();
        } else if (key.toLowerCase().includes('email')) {
          req.body[key] = req.body[key].toLowerCase().trim();
        } else {
          req.body[key] = sanitizeString(req.body[key]);
        }
      }
    }
  }
  next();
};
