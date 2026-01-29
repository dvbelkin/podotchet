import express from "express";
import cors from "cors";
import { config } from "./config";
import { requestId } from "./middleware/requestId";
import { requestLogger } from "./middleware/requestLogger";
import { errorHandler } from "./middleware/errorHandler";
import authRoutes from "./routes/auth";
import usersRoutes from "./routes/users";
import projectsRoutes from "./routes/projects";
import employeesRoutes from "./routes/employees";
import transactionsRoutes from "./routes/transactions";
import reportsRoutes from "./routes/reports";
import contractorsRoutes from "./routes/contractors";
import categoriesRoutes from "./routes/categories";

export const app = express();

app.use(requestId);
app.use(express.json({ limit: "2mb" }));
if (config.corsOrigin) {
  app.use(cors({ origin: config.corsOrigin, credentials: true }));
}
app.use(requestLogger);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/projects", projectsRoutes);
app.use("/api/employees", employeesRoutes);
app.use("/api/contractors", contractorsRoutes);
app.use("/api/categories", categoriesRoutes);
app.use("/api/transactions", transactionsRoutes);
app.use("/api/reports", reportsRoutes);

app.use(errorHandler);
