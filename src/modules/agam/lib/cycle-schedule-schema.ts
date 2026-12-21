import { z } from "zod";

const scheduleDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable()
  .optional();

export const scheduleSchema = z.object({
  hasbara: scheduleDate,
  selection_day: scheduleDate,
  fitness_test: scheduleDate,
  prep_day: scheduleDate,
  fitness_theory_test: scheduleDate,
  mabdak: scheduleDate,
  smach_start: scheduleDate,
  smach_fitness_1: scheduleDate,
  smach_fitness_2: scheduleDate,
  smach_theory_1: scheduleDate,
  smach_theory_2: scheduleDate,
  smach_end: scheduleDate,
  raan_interviews: scheduleDate,
  bahad1_intake: scheduleDate,
});
