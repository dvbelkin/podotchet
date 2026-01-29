import { randomUUID } from "crypto";
import { NextFunction, Request, Response } from "express";

export function requestId(req: Request, res: Response, next: NextFunction) {
  const existing = req.header("x-request-id");
  const id = existing && existing.trim().length > 0 ? existing : randomUUID();
  req.requestId = id;
  res.setHeader("X-Request-ID", id);
  next();
}
