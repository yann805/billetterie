import { Response } from 'express';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
    [k: string]: any;
  };
}

export function ok<T>(res: Response, data: T, status = 200, meta?: ApiResponse['meta']): Response {
  const body: ApiResponse<T> = { success: true, data };
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}

export function created<T>(res: Response, data: T): Response {
  return ok(res, data, 201);
}

export function paginated<T>(
  res: Response,
  data: T[],
  page: number,
  limit: number,
  total: number,
): Response {
  const totalPages = Math.ceil(total / limit) || 0;
  return ok(res, data, 200, { page, limit, total, totalPages });
}

export function fail(
  res: Response,
  code: string,
  message: string,
  status = 400,
  details?: any,
): Response {
  return res.status(status).json({ success: false, error: { code, message, details } });
}
