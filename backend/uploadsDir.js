import path from "path";
import { fileURLToPath } from "url";

// Where uploaded photos are saved (decorator's designs, customers' reference photos).
// On a hosting service, point UPLOADS_DIR to a permanent disk/volume so photos survive restarts.
export const UPLOADS_DIR = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(path.dirname(fileURLToPath(import.meta.url)), "uploads");
