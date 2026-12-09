import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const JWT_SECRET = process.env.JWT_SECRET || process.env.SESSION_SECRET || "big-profits-secret-key";

export interface AuthRequest extends Request {
  userId?: number;
  isAdmin?: boolean;
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { userId: number; isAdmin: boolean };
    const [user] = await db.select({ email: usersTable.email }).from(usersTable).where(eq(usersTable.id, payload.userId)).limit(1);
    if (!user || ["sipaainasioki@gmail.com", "rooneymuchira09@gmail.com"].includes(user.email.trim().toLowerCase())) {
      const restrictedEmail = user?.email.trim().toLowerCase();
      res.status(403).json({ error: restrictedEmail === "sipaainasioki@gmail.com"
        ? "Access to Tradollar is restricted because you have not disconnected your withdrawal M-PESA P2P number from the portfolio used to make your first deposit. Please disconnect that number from the portfolio and contact support for assistance."
        : restrictedEmail === "rooneymuchira09@gmail.com"
          ? "Access to Tradollar is restricted. Please contact official Tradollar support to review your account status."
          : "This account is restricted from accessing Tradollar." });
      return;
    }
    req.userId = payload.userId;
    req.isAdmin = payload.isAdmin;
    next();
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError || err instanceof jwt.TokenExpiredError) {
      res.status(401).json({ error: "Invalid token" });
      return;
    }
    res.status(500).json({ error: "Authentication check failed" });
    return;
  }
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.isAdmin) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
}

export function signToken(userId: number, isAdmin: boolean): string {
  return jwt.sign({ userId, isAdmin }, JWT_SECRET, { expiresIn: "7d" });
}
