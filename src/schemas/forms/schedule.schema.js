// ===== WEEKLY SCHEDULE FORM =====
// Input: the days in display order, each { name, blocks, starts } with 'HH:mm' strings. A day without
// blocks is closed and never checked. Problems are reported in day order.

import { z } from 'zod';

const day = z.object({
  name: z.string(),
  blocks: z.array(z.string()),
  // null = the day follows the general interval; a list = its own start times.
  starts: z.array(z.string()).nullable(),
});

export const scheduleFormSchema = z.array(day).superRefine((days, context) => {
  for (const { name, blocks, starts } of days) {
    if (blocks.length > 0 && starts && starts.length === 0) {
      context.addIssue({ code: 'custom', message: `${name}: marca al menos una hora o usa el intervalo general` });
    }
  }
});
