import "server-only";

import { randomBytes } from "node:crypto";

import { createServiceClient } from "@/lib/supabase/server";


const BUCKET = "mathgpt-uploads";
const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
const ALLOWED_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export { MAX_UPLOAD_BYTES as MAX_IMAGE_BYTES, MAX_UPLOAD_BYTES, ALLOWED_TYPES };

export async function uploadImage(
  buffer: Buffer,
  contentType: string,
): Promise<string> {
  const extension = ALLOWED_TYPES[contentType];
  if (!extension) throw new Error("Định dạng tệp không được hỗ trợ");
  if (buffer.length > MAX_UPLOAD_BYTES) throw new Error("Tệp quá lớn (tối đa 12MB)");

  const path = `uploads/${Date.now()}-${randomBytes(8).toString("hex")}.${extension}`;
  const service = createServiceClient();
  const { error } = await service.storage.from(BUCKET).upload(path, buffer, {
    contentType,
    upsert: false,
  });
  if (error) throw new Error(`Không tải được tệp: ${error.message}`);
  return path;
}

export async function getImage(
  path: string,
): Promise<{ buffer: Buffer; contentType: string } | null> {
  if (!/^uploads\/\d+-[0-9a-f]{16}\.(png|jpg|webp|pdf)$/.test(path)) return null;

  const service = createServiceClient();
  const { data, error } = await service.storage.from(BUCKET).download(path);
  if (error || !data) return null;

  const buffer = Buffer.from(await data.arrayBuffer());
  return { buffer, contentType: data.type || "image/png" };
}

export async function deleteImage(path: string): Promise<void> {
  const service = createServiceClient();
  await service.storage.from(BUCKET).remove([path]);
}
