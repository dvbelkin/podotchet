import { NextFunction, Request, Response } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { config } from "../config";
import { AuthUser } from "../types/models";

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.header("authorization");
  if (!header) {
    return res.status(401).json({ message: "Missing Authorization header" });
  }
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ message: "Invalid Authorization header" });
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret) as JwtPayload | string;
    if (typeof payload === "string") {
      return res.status(401).json({ message: "Invalid token" });
    }
    const roles = Array.isArray(payload.roles)
      ? (payload.roles as AuthUser["roles"])
      : payload.role
        ? ([payload.role] as AuthUser["roles"])
        : [];
    req.user = {
      id: Number(payload.sub ?? payload.id),
      username: String(payload.username ?? ""),
      roles,
      department: (payload.department as AuthUser["department"]) ?? null,
      full_name: (payload.full_name as AuthUser["full_name"]) ?? null
    };
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid token" });
  }
}
