// Client-side checks only. The server must validate actual file content.
const MAX_CV_SIZE = 5 * 1024 * 1024;

export function getCvFileError(file) {
  if (!file) return "Please select a CV file.";
  if (file.size > MAX_CV_SIZE) return "CV file size must not exceed 5 MB.";
  if (file.size === 0) return "CV file must not be empty.";
  const type = (file.type || "").toLowerCase();
  if (!/\.pdf$/i.test(file.name || "") ||
      (type && type !== "application/pdf" && type !== "application/octet-stream")) {
    return "Please select a PDF file.";
  }
  return "";
}

export function getImageFileError(file) {
  if (!file) return "Please select an image.";
  if (file.size === 0) return "Image file must not be empty.";
  const type = (file.type || "").toLowerCase();
  // Some browsers do not report a MIME type. Keep server-side handling for those files.
  if (type && type !== "application/octet-stream" && !type.startsWith("image/")) {
    return "Please select an image file.";
  }
  return "";
}
