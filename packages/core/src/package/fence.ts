import { z } from "zod";

export const RoleplayFenceAttrsSchema = z.object({
  id: z.string().min(1),
  package: z.string().min(1),
  heading: z.string().optional(),
  format: z.enum(["chat", "voice"]).optional(),
  mode: z.enum(["practice", "assessment"]).optional(),
});

export type RoleplayFenceAttrs = z.infer<typeof RoleplayFenceAttrsSchema>;

export function parseRoleplayFenceAttrs(input: unknown): RoleplayFenceAttrs {
  return RoleplayFenceAttrsSchema.parse(input);
}
