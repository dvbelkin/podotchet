import { app } from "./app";
import { config } from "./config";
import { logger } from "./logger";

app.listen(config.port, "0.0.0.0", () => {
  logger.info({ message: `API listening on ${config.port}` });
});
