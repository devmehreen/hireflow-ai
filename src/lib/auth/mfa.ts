import { authenticator } from "otplib";
import QRCode from "qrcode";

authenticator.options = { window: 1 };

export function generateMFASecret(): string {
  return authenticator.generateSecret();
}

export function generateMFAToken(secret: string): string {
  return authenticator.generate(secret);
}

export function verifyMFAToken(token: string, secret: string): boolean {
  return authenticator.verify({ token, secret });
}

export async function generateMFAQRCode(
  email: string,
  secret: string
): Promise<string> {
  const otpauth = authenticator.keyuri(email, "HireFlow AI", secret);
  return QRCode.toDataURL(otpauth);
}

export function generateBackupCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const code = Math.random().toString(36).substring(2, 10).toUpperCase();
    codes.push(code);
  }
  return codes;
}
