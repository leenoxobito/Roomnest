import { z } from "zod";

export const ROOM_TYPES = ["single", "shared", "studio", "appartment"] as const;

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const idParams = z.object({
  id: objectId,
});

export const listingBody = z.object({
  title: z.string().trim().min(5).max(120),

  description: z.string().trim().max(3000).default(""),

  rent: z.coerce.number().int().min(0).max(1_000_000),

  deposit: z.coerce.number().int().min(0).max(1_000_000),

  area: z.string().trim().min(2).max(80),

  city: z.string().trim().max(80).default("Kathmandu"),

  address: z.string().trim().max(200).default(""),

  lat: z.coerce.number().min(-90).max(90).optional(),

  lng: z.coerce.number().min(-180).max(180).optional(),

  roomType: z.enum(ROOM_TYPES),

  beds: z.coerce.number().int().min(1).max(20).default(1),

  amenities: z.array(z.string().trim().min(1).max(40)).max(30).default([]),

  availableFrom: z.coerce.date().optional(),

  status: z.enum(["draft", "published"]).default("draft"),
});

export const searchQuery = z.object({
  q: z.string().trim().max(100).optional(),

  area: z.string().trim().max(80).optional(),

  roomType: z.enum(ROOM_TYPES).optional(),

  minRent: z.coerce.number().min(0).optional(),

  maxRent: z.coerce.number().min(0).optional(),

  sort: z.enum(["newest", "rent_asc", "rent_desc", "rating"]).default("newest"),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const reportBody = z.object({
  reason: z.string().trim().min(5).max(500),
});
