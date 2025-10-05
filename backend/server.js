import express from "express";
import cors from "cors";
import bodyParser from "body-parser";
import multer from "multer";
import { generateQR } from "./utils/qrGenerator.js";
import { embedWatermark, extractWatermark } from "./utils/watermark.js";
import { signData, verifySignature } from "./utils/cryptoHelper.js";
import fs from "fs";
import path from "path";


const app = express();



app.use(cors()); // allow frontend access
app.use(bodyParser.json());
const FRONTEND_DIR = path.join(process.cwd(), "..", "frontend");
app.use(express.static(FRONTEND_DIR));




// Ensure upload and tmp directories exist
const UPLOAD_DIR = path.join(process.cwd(), "uploads");
const TMP_DIR = path.join(process.cwd(), "tmp");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR, { recursive: true });
const upload = multer({ dest: UPLOAD_DIR });
const PORT = 4000;

// 🟢 POST /generate
app.post("/generate", async (req, res) => {
  try {
    const { productId } = req.body;
    if (!productId) return res.status(400).json({ error: "productId required" });

    // 1️⃣ Sign the payload
    const { signature, publicKey } = signData(productId);

    // 2️⃣ Create QR payload
    const payload = { productId, signature };
    const qrBuffer = await generateQR(JSON.stringify(payload));

    // 3️⃣ Embed invisible watermark (LSB)
    const watermarked = await embedWatermark(qrBuffer, productId);

    // 4️⃣ Save and respond
  const filePath = path.join(TMP_DIR, `qr_${productId}.png`);
    fs.writeFileSync(filePath, watermarked);

    res.setHeader("Content-Type", "image/png");
    res.sendFile(path.resolve(filePath));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "QR generation failed" });
  }
});

// 🟣 POST /validate
// 🟣 POST /validate
// app.post("/validate", upload.single("image"), async (req, res) => {
//   try {
//     console.log("\n📥 /validate request received");
//     console.log("Headers:", req.headers);
//     console.log("Body fields:", req.body);
//     console.log("File info:", req.file ? req.file.path : "❌ No file uploaded");

//     const { decodedData } = req.body;
//     if (!req.file) {
//       console.error("❌ No image uploaded");
//       return res.status(400).json({ error: "Image file required" });
//     }

//     console.log("🔍 Extracting watermark...");
//     const hasWatermark = await extractWatermark(req.file.path);
//     console.log("✅ Watermark result:", hasWatermark);

//     console.log("🔐 Parsing and verifying signature...");
//     const dataObj = JSON.parse(decodedData);
//     console.log("Decoded data object:", dataObj);
//     const validSig = verifySignature(dataObj.productId, dataObj.signature);
//     console.log("✅ Signature valid:", validSig);

//     const verdict = hasWatermark && validSig ? "AUTHENTIC" : "CLONED/TAMPERED";
//     console.log(`🎯 Final Verdict: ${verdict}`);

//     fs.unlinkSync(req.file.path);
//     res.json({ hasWatermark, validSig, verdict });
//   } catch (err) {
//     console.error("❌ Validation failed:", err);
//     res.status(500).json({ error: err.message || "Validation failed" });
//   }
// });


app.post("/validate", upload.single("image"), async (req, res) => {
  try {
    console.log("📥 /validate request received");
    const { decodedData } = req.body;
    if (!req.file) {
      console.error("❌ No image uploaded");
      return res.status(400).json({ error: "Image file required" });
    }

    console.log("🔍 Extracting watermark...");
    const wm = await extractWatermark(req.file.path);
    const hasWatermark = wm.hasWatermark;

    console.log("🔐 Parsing and verifying signature...");
    const dataObj = JSON.parse(decodedData);
    const validSig = verifySignature(dataObj.productId, dataObj.signature);

    const verdict = hasWatermark && validSig ? "AUTHENTIC" : "CLONED/TAMPERED";

    console.log("✅ Watermark result:", wm);
    console.log(`✅ Signature valid: ${validSig}`);
    console.log(`🎯 Final Verdict: ${verdict}`);

    fs.unlinkSync(req.file.path);
    res.json({ ...wm, validSig, verdict });
  } catch (err) {
    console.error("❌ Validation failed:", err);
    res.status(500).json({ error: err.message || "Validation failed" });
  }
});

// Fallback: serve index.html for any unknown route
app.get("*", (req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, "index.html"));
});




app.listen(PORT, () => console.log(`✅ Server running on http://localhost:${PORT}`));
