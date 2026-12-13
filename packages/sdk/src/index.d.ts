import { Request, Response, NextFunction, ErrorRequestHandler } from "express";

export interface ApieMiddlewareOptions {
  apiKey: string;
  release?: string;
  apiUrl?: string;
  batchSize?: number;
  flushIntervalMs?: number;
}

export function apieMiddleware(
  options: ApieMiddlewareOptions,
): (req: Request, res: Response, next: NextFunction) => void;

export const apieErrorHandler: ErrorRequestHandler;

export function normalizeRoute(rawUrl: string): string;
export function createErrorFingerprint(message: string, stack?: string): string;
