import { z } from "zod";

export const CheckpointSchema = z.object({
  id: z.string(),
  label: z.string(),
  description: z.string(),
  criterionIds: z.array(z.string()).default([]),
  /** Optional on-demand nudge for learners who are stuck (gated by ui.showHints). */
  hint: z.string().optional(),
});

export type Checkpoint = z.infer<typeof CheckpointSchema>;
