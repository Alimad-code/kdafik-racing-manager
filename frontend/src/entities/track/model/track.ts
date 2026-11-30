import { z } from "zod";

export const trackProfileSchema = z.enum(["speed", "balanced", "technical"]);

const trackGeometryLayersSchema = z
  .object({
    racingLine: z.string().nullish(),
    pitLane: z.string().nullish(),
    curbs: z.array(z.string()),
    roadWidth: z.number().positive().nullish(),
    viewBox: z.string().nullish(),
    pitLaneOutline: z.string().nullish(),
    pitLaneWidth: z.number().positive().nullish(),
    startFinish: z.tuple([z.number(), z.number(), z.number()]).nullish()
  })
  .strict();

export type TrackGeometryLayers = z.infer<typeof trackGeometryLayersSchema>;

export const trackSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    country: z.string(),
    profile: trackProfileSchema,
    laps: z.number().int().positive(),
    lengthKm: z.number().positive(),
    climate: z
      .object({
        rainProbability: z.number().min(0).max(1),
        trackTemperatureMinC: z.number(),
        trackTemperatureMaxC: z.number(),
        variability: z.number().min(0).max(1)
      })
      .strict(),
    svgPath: z.string(),
    geometryLayers: trackGeometryLayersSchema.nullish()
  })
  .strict();

export type Track = z.infer<typeof trackSchema>;
export type TrackProfile = z.infer<typeof trackProfileSchema>;
