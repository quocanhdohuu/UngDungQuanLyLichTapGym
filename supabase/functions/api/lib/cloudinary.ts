// Lightweight Cloudinary upload using Web Crypto SHA-1 (Deno Edge compatible)
async function sha1Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function uploadImageToCloudinary(
  fileBytes: Uint8Array,
  mimeType = "image/jpeg",
  folder = "gymplan_nutrition",
): Promise<{ url: string; publicId: string } | null> {
  const cloudName = Deno.env.get("CLOUDINARY_CLOUD_NAME");
  const apiKey = Deno.env.get("CLOUDINARY_API_KEY");
  const apiSecret = Deno.env.get("CLOUDINARY_API_SECRET");
  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signString = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = await sha1Hex(signString);

  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < fileBytes.length; i += chunkSize) {
    binary += String.fromCharCode(...fileBytes.subarray(i, i + chunkSize));
  }
  const dataUri = `data:${mimeType};base64,${btoa(binary)}`;

  const form = new FormData();
  form.append("file", dataUri);
  form.append("folder", folder);
  form.append("timestamp", timestamp);
  form.append("api_key", apiKey);
  form.append("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`, {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("[Cloudinary] Upload failed:", res.status, errText);
    return null;
  }

  const json = await res.json();
  return {
    url: json.secure_url || json.url,
    publicId: json.public_id,
  };
}
