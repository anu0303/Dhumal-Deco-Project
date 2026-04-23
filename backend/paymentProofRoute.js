import express from "express";
import multer from "multer";

const router = express.Router();

// STORAGE CONFIG
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({ storage });

// ROUTE
router.post("/proof", upload.single("proof"), async (req, res) => {
  const { bookingId } = req.body;

  try {
    console.log("Booking:", bookingId);
    console.log("File:", req.file.filename);

    // ⚠️ KEEP YOUR DB SAME — no changes
    // (You can later connect this)

    res.json({
      success: true,
      file: req.file.filename,
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Upload failed" });
  }
});

export default router;