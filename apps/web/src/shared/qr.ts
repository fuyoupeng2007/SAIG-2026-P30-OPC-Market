import QRCode from "qrcode";
export const makeQR = (url: string) =>
  QRCode.toDataURL(url, { width: 360, margin: 4, errorCorrectionLevel: "M" });
