// middleware/auth.js
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
dotenv.config();

import fs from 'fs';

// core auth middleware (named export)
export const authMiddleware = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    console.log(`[Auth] Header: ${authHeader ? "Present" : "Missing"}`);

    if (!authHeader) return res.status(401).json({ error: "Missing authorization header" });

    const token = authHeader.split(" ")[1];
    if (!token) return res.status(401).json({ error: "Missing token" });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    console.log(`[Auth] Success: ${JSON.stringify(decoded)}`);
    return next();
  } catch (err) {
    console.error(`[Auth] Error: ${err.message}`);
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};

// helper middleware: require admin role
export const requireAdmin = (req, res, next) => {
  // first ensure user authenticated
  if (!req.user) return res.status(401).json({ error: "Not authenticated" });
  if (req.user.role !== "admin") return res.status(403).json({ error: "Admin only" });
  return next();
};

// default export for backwards compatibility
const defaultExport = authMiddleware;
export default defaultExport;
