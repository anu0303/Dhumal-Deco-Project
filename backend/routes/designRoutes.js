import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { q } from "../notificationService.js";
import { findEvent } from "../../src/data/events.js";
import { requireAdmin } from "../auth.js";
import { logActivity } from "../historyService.js";
import { UPLOADS_DIR } from "../uploadsDir.js";

// ✅ "Our Designs": photos of Dhumal Decorator's own past work.
// The admin uploads them; customers see them on the event page and can pick one as the theme for their booking.
const router = express.Router();

const designDir = path.join(UPLOADS_DIR, "designs");
fs.mkdirSync(designDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: designDir,
    filename: (req, file, cb) =>
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) =>
    /^image\/(jpeg|png|webp)$/.test(file.mimetype) ? cb(null, true) : cb(new Error("Only JPG, PNG or WEBP photos are allowed")),
});

// GET /api/designs?event=Birthday → uploaded designs (all events when no filter)
router.get("/", async (req, res) => {
  try {
    const event = req.query.event ? findEvent(req.query.event) : null;
    const rows = event
      ? await q("SELECT * FROM designs WHERE eventType = ? ORDER BY id DESC", [event.name])
      : await q("SELECT * FROM designs ORDER BY id DESC");
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load designs" });
  }
});

// POST /api/designs  (form: photo, eventType, packageName, title)  — admin. Every design belongs to one package.
router.post("/", requireAdmin, (req, res) =>
  upload.single("photo")(req, res, async (err) => {
    const removeFile = () => req.file && fs.unlink(req.file.path, () => {});
    if (err) {
      return res.status(400).json({ error: err.code === "LIMIT_FILE_SIZE" ? "Photo must be under 8 MB" : err.message });
    }

    const event = findEvent(req.body.eventType);
    const title = String(req.body.title || "").trim().slice(0, 100);
    const packageName = String(req.body.packageName || "").trim() || null;

    if (!req.file) return res.status(400).json({ error: "Please choose a photo" });
    if (!event) return removeFile(), res.status(400).json({ error: "Please choose the event" });
    if (title.length < 3) return removeFile(), res.status(400).json({ error: "Please give the design a name" });
    if (!packageName || !event.packages.some((p) => p.name === packageName)) {
      return removeFile(), res.status(400).json({ error: "Please choose a valid package" });
    }

    try {
      const file = `uploads/designs/${req.file.filename}`;
      const result = await q("INSERT INTO designs (eventType, packageName, title, file) VALUES (?, ?, ?, ?)", [
        event.name,
        packageName,
        title,
        file,
      ]);
      logActivity(req, "Uploaded design", "design", result.insertId, `${event.name} · ${packageName} · ${title}`);
      res.json({ id: result.insertId, eventType: event.name, packageName, title, file });
    } catch (e) {
      console.error(e);
      removeFile();
      res.status(500).json({ error: "Could not save the design" });
    }
  })
);

// DELETE /api/designs/:id — admin. The photo file is kept so old bookings still show it.
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const [d] = await q("SELECT title FROM designs WHERE id = ?", [req.params.id]);
    await q("DELETE FROM designs WHERE id = ?", [req.params.id]);
    logActivity(req, "Removed design", "design", req.params.id, d?.title);
    res.json({ message: "Design removed" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not remove the design" });
  }
});

export default router;
