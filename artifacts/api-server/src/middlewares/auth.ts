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
    const normalizedEmail = user?.email.trim().toLowerCase();
    if (!user || ["sipaainasioki@gmail.com", "rooneymuchira09@gmail.com", "levismiguel88@gmail.com", "iyanohmcool@gmail.com", "smalohmjamo@gmail.com", "nancykarunditu@gmail.com", "villarieskoech139@gmail.com", "topsha04@gmail.com"].includes(normalizedEmail || "")) {
      const message = !user
        ? "Unauthorized"
        : normalizedEmail === "villarieskoech139@gmail.com" || normalizedEmail === "nancykarunditu@gmail.com" || normalizedEmail === "topsha04@gmail.com"
          ? "Your Tradollar trading account has been frozen due to inactivity. Login and account creation are disabled. Please contact Tradollar support for assistance."
          : normalizedEmail === "smalohmjamo@gmail.com"
          ? "Your Tradollar account has been suspended and access is restricted. Please contact Tradollar support for assistance."
          : normalizedEmail === "iyanohmcool@gmail.com"
            ? "Your Tradollar account is temporarily suspended pending review. Reason: non-cooperation with the Tradollar team. Please contact Tradollar support to discuss the suspension and request a review."
            : "Access to Tradollar is restricted because you have not disconnected your withdrawal M-PESA P2P number from the portfolio used to make your first deposit. Please disconnect that number from the portfolio and contact support for assistance.";
      res.status(403).json({ error: message });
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
