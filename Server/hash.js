// hash.js (ESM Version)
import bcrypt from "bcryptjs";

async function generate() {
  const pass = "123456";
  const hash = await bcrypt.hash(pass, 10);
  console.log("HASH:", hash);
}

generate();
