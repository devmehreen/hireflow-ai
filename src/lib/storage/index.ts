import { promises as fs } from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";

const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
];

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export interface UploadResult {
  key: string;
  url: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
}

function getStorageMode(): "local" | "s3" {
  return process.env.STORAGE_MODE === "s3" ? "s3" : "local";
}

export function validateFile(
  file: { size: number; type: string; name: string }
): { valid: boolean; error?: string } {
  if (file.size > MAX_FILE_SIZE) {
    return { valid: false, error: "File size exceeds 10MB limit" };
  }
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: "Only PDF and DOCX files are allowed",
    };
  }
  return { valid: true };
}

export async function uploadFile(
  buffer: Buffer,
  fileName: string,
  mimeType: string,
  folder = "documents"
): Promise<UploadResult> {
  const ext = path.extname(fileName);
  const key = `${folder}/${uuidv4()}${ext}`;

  if (getStorageMode() === "s3") {
    return uploadToS3(buffer, key, fileName, mimeType);
  }

  return uploadToLocal(buffer, key, fileName, mimeType);
}

async function uploadToLocal(
  buffer: Buffer,
  key: string,
  fileName: string,
  mimeType: string
): Promise<UploadResult> {
  const storagePath =
    process.env.LOCAL_STORAGE_PATH ?? path.join(process.cwd(), "uploads");
  const fullPath = path.join(storagePath, key);
  const dir = path.dirname(fullPath);

  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(fullPath, buffer);

  return {
    key,
    url: `/api/files/${key}`,
    fileName,
    fileSize: buffer.length,
    mimeType,
  };
}

async function uploadToS3(
  buffer: Buffer,
  key: string,
  fileName: string,
  mimeType: string
): Promise<UploadResult> {
  const bucket = process.env.AWS_S3_BUCKET;
  if (!bucket) throw new Error("AWS_S3_BUCKET not configured");

  const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
  const client = new S3Client({
    region: process.env.AWS_REGION ?? "eu-west-2",
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
    },
  });

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: mimeType,
      Metadata: { originalName: fileName },
    })
  );

  const url = `https://${bucket}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;

  return {
    key,
    url,
    fileName,
    fileSize: buffer.length,
    mimeType,
  };
}

export async function getFileBuffer(key: string): Promise<Buffer> {
  if (getStorageMode() === "s3") {
    const bucket = process.env.AWS_S3_BUCKET;
    const { S3Client, GetObjectCommand } = await import("@aws-sdk/client-s3");
    const client = new S3Client({
      region: process.env.AWS_REGION ?? "eu-west-2",
    });
    const response = await client.send(
      new GetObjectCommand({ Bucket: bucket, Key: key })
    );
    const stream = response.Body as NodeJS.ReadableStream;
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  const storagePath =
    process.env.LOCAL_STORAGE_PATH ?? path.join(process.cwd(), "uploads");
  return fs.readFile(path.join(storagePath, key));
}

export async function deleteFile(key: string): Promise<void> {
  if (getStorageMode() === "s3") {
    const bucket = process.env.AWS_S3_BUCKET;
    const { S3Client, DeleteObjectCommand } = await import("@aws-sdk/client-s3");
    const client = new S3Client({
      region: process.env.AWS_REGION ?? "eu-west-2",
    });
    await client.send(
      new DeleteObjectCommand({ Bucket: bucket, Key: key })
    );
    return;
  }

  const storagePath =
    process.env.LOCAL_STORAGE_PATH ?? path.join(process.cwd(), "uploads");
  await fs.unlink(path.join(storagePath, key)).catch(() => {});
}
