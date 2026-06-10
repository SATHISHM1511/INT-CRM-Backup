// utils/hashPassword.js (ESM Version)
import bcrypt from "bcryptjs";

export default async function hashPassword(plain) {
  const salt = await bcrypt.genSalt(10);
  return await bcrypt.hash(plain, salt);
}
