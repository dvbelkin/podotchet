import { ZodSchema } from "zod";
import { Response } from "express";

export function validate<T>(schema: ZodSchema<T>, data: unknown, res: Response): T | null {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    res.status(400).json({
      message: "Validation error",
      errors: parsed.error.flatten()
    });
    return null;
  }
  return parsed.data;
}
