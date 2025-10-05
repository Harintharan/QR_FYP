// const video = document.getElementById("video");
// const canvas = document.getElementById("canvas");
// const ctx = canvas.getContext("2d");
// const statusText = document.getElementById("status");
// const BACKEND_URL = "http://192.168.1.10:4000";

// navigator.mediaDevices
//   .getUserMedia({ video: { facingMode: "environment" } })
//   .then((stream) => (video.srcObject = stream))
//   .catch((err) => (statusText.textContent = "Camera Error: " + err));

// setInterval(scanFrame, 1000);

// async function scanFrame() {
//   canvas.width = video.videoWidth;
//   canvas.height = video.videoHeight;
//   ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
//   const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
//   const code = jsQR(imageData.data, imageData.width, imageData.height);
//   if (code) {
//     statusText.textContent = "QR detected, validating...";
//     await validate(code.data, canvas);
//   }
// }

// async function validate(decodedData, canvas) {
//   const blob = await new Promise((resolve) =>
//     canvas.toBlob(resolve, "image/png")
//   );
//   const formData = new FormData();
//   formData.append("image", blob, "frame.png");
//   formData.append("decodedData", decodedData);

//   const res = await fetch(`${BACKEND_URL}/validate`, {
//     method: "POST",
//     body: formData,
//   });
//   const data = await res.json();
//   statusText.textContent = `✅ Result: ${data.verdict}`;
// }
//..............................................................

// const video = document.getElementById("video");
// const canvas = document.getElementById("canvas");
// const ctx = canvas.getContext("2d");
// const statusText = document.getElementById("status");





// console.log("🟢 Scanner initializing...");





// // Change to your local or ngrok backend URL:
// //const BACKEND_URL = "http://192.168.1.10:4000"; 

// // 🟢 Start camera
// navigator.mediaDevices
//   .getUserMedia({ video: { facingMode: "environment" } })
//   .then((stream) => {
//     console.log("📸 Camera stream started");
//     video.srcObject = stream;
//   })
//   .catch((err) => {
//     console.error("Camera Error:", err);
//     statusText.textContent = "Camera Error: " + err.message;
//   });


//   let lastVerdict = null;

// async function scanFrame() {
//   if (video.readyState !== 4) return;
//   canvas.width = video.videoWidth;
//   canvas.height = video.videoHeight;
//   ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

//   const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
//   const code = jsQR(imageData.data, imageData.width, imageData.height);

//   if (code) {
//     if (lastVerdict) return; // already validated once
//     statusText.textContent = "QR detected, validating...";
//     await validate(code.data);
//   }
// }


// setInterval(scanFrame, 250);




// async function validate(decodedData) {
//   const blob = await new Promise((resolve) =>
//     canvas.toBlob(resolve, "image/png")
//   );

//   console.log("🧾 Starting validation...");
//   console.log("Decoded QR data:", decodedData);

//   const formData = new FormData();
//   formData.append("image", blob, "frame.png");
//   formData.append("decodedData", decodedData);

//   try {
//     console.log("📡 Sending POST to:", `/validate`);
//     const res = await fetch("/validate", {
//       method: "POST",
//       body: formData,
//     });

//     console.log("🔢 Response status:", res.status, res.statusText);
//     const text = await res.text();
//     console.log("🧩 Raw server response:", text);

//     let data;
//     try {
//       data = JSON.parse(text);
//     } catch (e) {
//       console.error("❌ JSON parse error:", e);
//       statusText.textContent = "❌ Invalid JSON from server";
//       return;
//     }

//     if (data.verdict) {
//       console.log("✅ Parsed verdict:", data.verdict);
//       document.body.style.background =
//         data.verdict === "AUTHENTIC" ? "#4ade80" : "#f87171";
//       statusText.textContent = `🔎 Verdict: ${data.verdict}`;
//       if (navigator.vibrate)
//         navigator.vibrate(data.verdict === "AUTHENTIC" ? [100, 50, 100] : [200]);
//     } else {
//       console.warn("⚠️ Server returned no verdict:", data);
//       statusText.textContent = "❌ Validation failed: " + data.error;
//     }
//   } catch (err) {
//     console.error("🚨 Fetch error:", err);
//     statusText.textContent = "❌ Network/Server Error";
//   }
// }


//.....................................................


const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const statusText = document.getElementById("status");

console.log("🟢 Scanner initializing...");

let stream = null;
let lastActiveTime = Date.now();
let lastVerdict = null;
let lastScanTime = 0;

// 🟢 Start or restart camera stream
async function startCamera() {
  try {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }

    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
    });

    video.srcObject = stream;
    await video.play();
    console.log("📸 Camera stream started");
    statusText.textContent = "Camera active — point at QR code";
    lastActiveTime = Date.now();
  } catch (err) {
    console.error("🚨 Camera Error:", err);
    statusText.textContent = "Camera Error: " + err.message;
  }
}

// 🧩 Ensure camera stays alive (restarts if frozen)
async function ensureCamera() {
  const elapsed = (Date.now() - lastActiveTime) / 1000;

  if (!video.srcObject || elapsed > 30) {
    console.warn(
      "📷 Camera inactive for",
      elapsed.toFixed(1),
      "seconds — restarting..."
    );
    statusText.textContent = "Reconnecting camera…";
    await startCamera();
  }
}

// 🧠 Main scanning loop (using requestAnimationFrame)
async function scanLoop() {
  try {
    if (video.readyState === 4) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height);

      if (code && !lastVerdict) {
        // prevent spamming multiple validations
        const now = Date.now();
        if (now - lastScanTime > 1500) {
          lastScanTime = now;
          statusText.textContent = "QR detected — validating…";
          await validate(code.data);
          lastActiveTime = Date.now();
        }
      }
    }
  } catch (err) {
    console.error("⚠️ Scan loop error:", err);
  }

  await ensureCamera();
  requestAnimationFrame(scanLoop);
}

// 🧾 Validate QR against backend
async function validate(decodedData) {
  try {
    console.log("🧾 Starting validation...");
    console.log("Decoded QR data:", decodedData);

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png", 0.9)
    );

    const formData = new FormData();
    formData.append("image", blob, "frame.png");
    formData.append("decodedData", decodedData);

    console.log("📡 Sending POST → /validate");
    const res = await fetch("/validate", {
      method: "POST",
      body: formData,
    });

    console.log("🔢 Response:", res.status, res.statusText);
    const text = await res.text();
    console.log("🧩 Raw server response:", text);

    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      console.error("❌ JSON parse error:", e);
      statusText.textContent = "❌ Invalid JSON from server";
      return;
    }

    if (data.verdict) {
      console.log("✅ Verdict:", data.verdict);
      lastVerdict = data.verdict;
      document.body.style.background =
        data.verdict === "AUTHENTIC" ? "#4ade80" : "#f87171";
      statusText.textContent = `🔎 Result: ${data.verdict}`;
      if (navigator.vibrate)
        navigator.vibrate(
          data.verdict === "AUTHENTIC" ? [100, 50, 100] : [200]
        );
    } else {
      console.warn("⚠️ Server returned no verdict:", data);
      statusText.textContent = "❌ Validation failed: " + data.error;
    }

    // 🕒 Automatically reset verdict after 60s (allow next scan)
    setTimeout(() => {
      lastVerdict = null;
      document.body.style.background = "#111";
      statusText.textContent = "Ready for next scan";
      console.log("♻️ Resetting for next scan...");
    }, 60000);
  } catch (err) {
    console.error("🚨 Fetch error:", err);
    statusText.textContent = "❌ Network/Server Error";
  }
}

// 🚀 Initialize
startCamera();
requestAnimationFrame(scanLoop);

