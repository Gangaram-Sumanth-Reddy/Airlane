import { mkdir, open, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import type { BookingStoreData, BookingRecord, EnquiryRecord } from "./types";

const emptyData = (): BookingStoreData => ({ bookings: [], enquiries: [] });

async function withLock<T>(filePath: string, task: () => Promise<T>): Promise<T> {
  const lockPath = `${filePath}.lock`;
  await mkdir(path.dirname(filePath), { recursive: true });

  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const handle = await open(lockPath, "wx");
      try {
        return await task();
      } finally {
        await handle.close();
        await unlink(lockPath).catch(() => undefined);
      }
    } catch (error) {
      const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
      if (code !== "EEXIST") throw error;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }

  throw new Error("Booking store is busy. Try again.");
}

async function readData(filePath: string): Promise<BookingStoreData> {
  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<BookingStoreData>;
    return {
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
      enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
    };
  } catch (error) {
    const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
    if (code === "ENOENT") return emptyData();
    throw error;
  }
}

async function writeData(filePath: string, data: BookingStoreData): Promise<void> {
  const temporary = `${filePath}.${process.pid}.tmp`;
  await writeFile(temporary, JSON.stringify(data), "utf8");
  await rename(temporary, filePath);
}

export async function saveBooking(filePath: string, record: BookingRecord): Promise<{ record: BookingRecord; created: boolean }> {
  return withLock(filePath, async () => {
    const data = await readData(filePath);
    const existing = data.bookings.find((booking) => booking.idempotencyKey === record.idempotencyKey);
    if (existing) {
      if (existing.payloadFingerprint !== record.payloadFingerprint) {
        const error = new Error("This submission key was already used for a different request.");
        error.name = "IdempotencyConflict";
        throw error;
      }
      return { record: existing, created: false };
    }

    if (data.bookings.some((booking) => booking.id === record.id)) {
      const error = new Error("Booking reference collision.");
      error.name = "ReferenceCollision";
      throw error;
    }

    data.bookings.push(record);
    await writeData(filePath, data);
    return { record, created: true };
  });
}

export async function saveEnquiry(filePath: string, record: EnquiryRecord): Promise<{ record: EnquiryRecord; created: boolean }> {
  return withLock(filePath, async () => {
    const data = await readData(filePath);
    const existing = data.enquiries.find((enquiry) => enquiry.idempotencyKey === record.idempotencyKey);
    if (existing) {
      if (existing.payloadFingerprint !== record.payloadFingerprint) {
        const error = new Error("This submission key was already used for a different request.");
        error.name = "IdempotencyConflict";
        throw error;
      }
      return { record: existing, created: false };
    }
    if (data.enquiries.some((enquiry) => enquiry.id === record.id)) {
      const error = new Error("Enquiry reference collision.");
      error.name = "ReferenceCollision";
      throw error;
    }
    data.enquiries.push(record);
    await writeData(filePath, data);
    return { record, created: true };
  });
}
