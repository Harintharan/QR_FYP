import QRCode from "qrcode";

export async function generateQR(data) {
  return await QRCode.toBuffer(data, {
    errorCorrectionLevel: "H",
    type: "png",
    width: 400,
  });
}
