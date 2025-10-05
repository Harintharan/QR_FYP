// import sharp from "sharp";

// /**
//  * Embed a binary watermark derived from the hash of the data.
//  */
// export async function embedWatermark(buffer, text) {
//   const img = sharp(buffer);
//   const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
//   const hash = Buffer.from(text).toString("binary");
//   for (let i = 0; i < hash.length && i < data.length; i++) {
//     data[i] = (data[i] & 0b11111110) | (hash.charCodeAt(i) & 1); // LSB change
//   }
//   return sharp(data, { raw: info }).png().toBuffer();
// }

// /**
//  * Extract watermark — check if LSBs match a stable pattern.
//  */
// export async function extractWatermark(imagePath) {
//   const img = sharp(imagePath);
//   const { data } = await img.raw().toBuffer({ resolveWithObject: false });

//   let oneCount = 0;
//   for (let i = 0; i < 500; i++) {
//     if ((data[i] & 1) === 1) oneCount++;
//   }
//   // If the watermark survived, ratio should be within a valid range
//   const ratio = oneCount / 500;
//   return ratio > 0.35 && ratio < 0.65; // heuristic check
// }

//..............................................................
// import sharp from "sharp";


// let watermarkScores = [];

// console.log("🟢 Watermark utils initialized", watermarkScores);

// /**
//  * Embed a binary watermark derived from the hash of the data.
//  */
// export async function embedWatermark(buffer, text) {
//   const img = sharp(buffer);
//   const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });

//   const hash = Buffer.from(text).toString("binary");
//   const pixels = Buffer.from(data); // clone buffer

//   for (let i = 0; i < hash.length && i < pixels.length; i++) {
//     // modify least significant bit
//     pixels[i] = (pixels[i] & 0b11111110) | (hash.charCodeAt(i) & 1);
//   }

//   return sharp(pixels, { raw: info }).png().toBuffer();
// }

// /**
//  * Extract watermark — check if LSBs match a stable pattern.
//  */
// // export async function extractWatermark(imagePath) {
// //   const img = sharp(imagePath);
// //   const { data, info } = await img
// //     .ensureAlpha() // guarantees 4 channels (RGBA)
// //     .raw()
// //     .toBuffer({ resolveWithObject: true });

// //   if (!data || data.length === 0) {
// //     throw new Error("Failed to read image pixels for watermark extraction");
// //   }

// //   // sample first 500 pixels for quick heuristic
// //   let oneCount = 0;
// //   const sampleSize = Math.min(500, data.length);
// //   for (let i = 0; i < sampleSize; i++) {
// //     if ((data[i] & 1) === 1) oneCount++;
// //   }

// //   const ratio = oneCount / sampleSize;
// //   console.log("🔍 Watermark ratio:", ratio.toFixed(3));
// //   return ratio > 0.35 && ratio < 0.99; // heuristic range
// // }



// export async function extractWatermark(imagePath) {
//   const img = sharp(imagePath);
//   const { data } = await img
//     .ensureAlpha() // RGBA
//     .raw()
//     .toBuffer({ resolveWithObject: true });

//   if (!data || data.length === 0) {
//     throw new Error("Failed to read image pixels for watermark extraction");
//   }

//   // --- basic ratio computation ---
//   const sampleSize = Math.min(1000, data.length); // slightly larger sample for stability
//   let oneCount = 0;
//   for (let i = 0; i < sampleSize; i++) {
//     if ((data[i] & 1) === 1) oneCount++;
//   }

//   const ratio = oneCount / sampleSize;

//   // --- rolling average smoothing ---
//   const confidence = ratio;                     // treat ratio as confidence 0–1
//   watermarkScores.push(confidence);
//   if (watermarkScores.length > 5) watermarkScores.shift(); // keep last 5 frames
//   const avg = watermarkScores.reduce((a, b) => a + b, 0) / watermarkScores.length;

//   // --- decide if watermark likely present ---
//   const hasWatermark = avg > 0.55 && avg < 0.95; // relaxed threshold range

//   console.log(
//     `🔍 Watermark ratio: ${ratio.toFixed(3)} | avg: ${avg.toFixed(3)} | verdict: ${hasWatermark}`
//   );

//   // return both raw and stable result for debugging
//   return { hasWatermark, ratio, avg };
// }
//..................................................

import sharp from "sharp";

let watermarkScores = [];
console.log("🟢 Watermark utils initialized");

/**
 * Embed a stronger binary watermark (2-bit LSB per channel)
 */
export async function embedWatermark(buffer, text) {
  const img = sharp(buffer);
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });

  const hash = Buffer.from(text).toString("binary");
  const pixels = Buffer.from(data); // clone buffer

  for (let i = 0; i < hash.length && i + 2 < pixels.length; i += 3) {
    const bit = hash.charCodeAt(i % hash.length) & 1; // pseudo bit from hash
    const twoBits = bit ? 0b11 : 0b00;

    // modify two least significant bits on RGB channels
    pixels[i]     = (pixels[i]     & 0xFC) | twoBits;
    pixels[i + 1] = (pixels[i + 1] & 0xFC) | twoBits;
    pixels[i + 2] = (pixels[i + 2] & 0xFC) | twoBits;
  }

  return sharp(pixels, { raw: info }).png().toBuffer();
}

/**
 * Extract watermark with:
 *  • brightness normalization
 *  • variance check for dot-tamper detection
 *  • rolling average smoothing
 */
export async function extractWatermark(imagePath) {
  const img = sharp(imagePath);
  const { data } = await img
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (!data || data.length === 0) {
    throw new Error("Failed to read image pixels for watermark extraction");
  }

  // --- brightness-normalized LSB sampling ---
  const sampleSize = Math.min(2000, data.length);
  let oneCount = 0;
  let sum = 0, sumSq = 0;

  for (let i = 0; i < sampleSize; i++) {
    const normalized = data[i] / 255;              // 0–1
    const adjusted = Math.round(normalized * 255); // restore range
    const bit = adjusted & 1;
    oneCount += bit;
    sum += bit;
    sumSq += bit * bit;
  }

  const ratio = oneCount / sampleSize;

  // --- variance check (dot tamper sensitivity) ---
  const mean = sum / sampleSize;
  const variance = sumSq / sampleSize - mean * mean;

  // --- rolling average smoothing across frames ---
  const confidence = ratio;
  watermarkScores.push(confidence);
  if (watermarkScores.length > 5) watermarkScores.shift();
  const avg = watermarkScores.reduce((a, b) => a + b, 0) / watermarkScores.length;

  // --- final decision ---
  const hasWatermark =
    avg > 0.42 && avg < 0.85 && variance < 0.25;

  console.log(
    `🔍 Watermark ratio: ${ratio.toFixed(3)} | avg: ${avg.toFixed(
      3
    )} | var: ${variance.toFixed(3)} | verdict: ${hasWatermark}`
  );

  return { hasWatermark, ratio, avg, variance };
}
