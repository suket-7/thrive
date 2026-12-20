import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { parse } from "../http";
import { Waitlist } from "../models";

/** Sign-ups from movewiththrive.com/waitlist. Public, so it is rate limited and never says whether an email was already there. */
const r = Router();

const limit = rateLimit({
  windowMs: 60 * 60_000, limit: 20, standardHeaders: "draft-8", legacyHeaders: false,
  message: { error: "Too many attempts. Please try again in an hour." },
});

r.post("/waitlist", limit, async (req, res) => {
  const body = parse(z.object({
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    /** Where the visitor came from, e.g. "instagram" for /waitlist?from=instagram. */
    from: z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{1,40}$/).optional().catch(undefined),
    /** Hidden on the page. Only bots fill it in. */
    company: z.string().max(200).optional(),
  }), req.body);
  if (!body.company) {
    try {
      await Waitlist.updateOne({ email: body.email }, { $setOnInsert: { email: body.email, from: body.from } }, { upsert: true });
    } catch (e) {
      // Two identical sign-ups at the same moment: the first one saved it.
      if ((e as { code?: number }).code !== 11000) throw e;
    }
  }
  res.json({ ok: true });
});

export default r;
