// Repo images, audio and video are inlined as base64 data URLs. The MIME has to match the file:
// browsers sniff raster formats and forgive a wrong label, but never promote a
// data URL to SVG — an `.svg` served as `image/jpeg` renders as a broken image.
const MIME_BY_EXTENSION: Record<string, string> = {
  aac: "audio/aac",
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  oga: "audio/ogg",
  ogg: "audio/ogg",
  wav: "audio/wav",
  mp4: "video/mp4",
  ogv: "video/ogg",
  webm: "video/webm",
  avif: "image/avif",
  bmp: "image/bmp",
  gif: "image/gif",
  ico: "image/x-icon",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  svg: "image/svg+xml",
  webp: "image/webp"
}

export const mediaMimeType = (path: string): string => {
  const extension = path.split(".").pop()?.toLowerCase() ?? ""

  return MIME_BY_EXTENSION[extension] ?? "image/jpeg"
}

export const toMediaDataUrl = (path: string, base64: string): string =>
  `data:${mediaMimeType(path)};charset=utf-8;base64,${base64.replace(/\s/g, "")}`
