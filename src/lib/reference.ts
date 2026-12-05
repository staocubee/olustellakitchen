import { randomInt } from "node:crypto";
import { Prisma } from "@prisma/client";

/** "ORD-2026-8492" / "BKG-2026-3041" */
export function makeReference(prefix: "ORD" | "BKG") {
  return `${prefix}-${new Date().getFullYear()}-${randomInt(1000, 10000)}`;
}

/**
 * Runs `create` with a fresh reference, retrying when the random reference
 * collides with an existing one (unique-constraint error P2002). After a few
 * collisions it widens to six digits so a busy year never runs out.
 */
export async function withUniqueReference<T>(
  prefix: "ORD" | "BKG",
  create: (reference: string) => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const reference =
      attempt < 5 ? makeReference(prefix) : `${prefix}-${new Date().getFullYear()}-${randomInt(100000, 1000000)}`;
    try {
      return await create(reference);
    } catch (error) {
      const collision = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
      if (!collision) throw error;
    }
  }
  throw new Error("Could not generate a unique reference. Please try again.");
}
