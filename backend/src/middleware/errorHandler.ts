import { NextFunction, Request, Response } from "express";
import { logger } from "../logger";

export function errorHandler(err: Error, req: Request, res: Response, _next: NextFunction) {
  logger.error({
    message: err.message,
    stack: err.stack,
    request_id: req.requestId,
    user_id: req.user?.id ?? null
  });
  res.status(500).json({ message: "Internal Server Error" });
}
