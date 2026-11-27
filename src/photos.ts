export const validPhoto = (value: unknown): value is string =>
  typeof value === "string" &&
  value.length <= 100_000 &&
  /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);

/** Decode and re-encode locally: only a small, square JPEG enters saved data. */
export async function preparePhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/") || file.size > 20 * 1024 * 1024)
    throw Error("Choose an image smaller than 20 MB.");
  const url = URL.createObjectURL(file);
  try {
    const source = new Image();
    source.src = url;
    try {
      await source.decode();
    } catch {
      throw Error(
        "This photo could not be opened. Try a JPEG, PNG or WebP image.",
      );
    }
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 192;
    const context = canvas.getContext("2d");
    if (!context) throw Error("Photo editing is unavailable in this browser.");
    const side = Math.min(source.naturalWidth, source.naturalHeight);
    if (!side) throw Error("Choose a valid image.");
    context.fillStyle = "#f9f6eb";
    context.fillRect(0, 0, 192, 192);
    context.drawImage(
      source,
      (source.naturalWidth - side) / 2,
      (source.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      192,
      192,
    );
    const photo = canvas.toDataURL("image/jpeg", 0.8);
    if (!validPhoto(photo))
      throw Error(
        "This photo could not be made small enough. Try another image.",
      );
    return photo;
  } finally {
    URL.revokeObjectURL(url);
  }
}
