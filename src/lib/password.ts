import bcrypt from "bcryptjs";

// Define the default cost factor for hashing
export const BCRYPT_COST = 12;

// Hash a password using the configured cost factor
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

// Verify a plain text password against a stored hash
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
