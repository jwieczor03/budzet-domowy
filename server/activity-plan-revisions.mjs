const fullPlan = "activity-plan";
const planKindsBySection = {
  schedule: [fullPlan, "activity-schedule"],
  workouts: [fullPlan, "activity-workouts"],
  diet: [fullPlan, "activity-diet"],
};

export function revisionForPlan(state, plan) {
  return state.planRevisions && Object.hasOwn(state.planRevisions, plan.id)
    ? state.planRevisions[plan.id]
    : { from: plan.start, kind: fullPlan };
}

/**
 * @template {{ id: string, start: string, end: string }} Plan
 * @param {{ plans?: Plan[], planRevisions?: Record<string, { from: string, kind: string }> }} state
 * @param {string} date
 * @param {"schedule" | "workouts" | "diet"} section
 */
export function planForDate(state, date, section) {
  const plans = state.plans ?? [];
  for (let index = plans.length - 1; index >= 0; index--) {
    const plan = plans[index];
    const revision = revisionForPlan(state, plan);
    if (
      plan.start <= date &&
      revision.from <= date &&
      plan.end >= date &&
      planKindsBySection[section].includes(revision.kind)
    ) {
      return plan;
    }
  }
}

export function effectivePlanRanges(state, from, to) {
  const nextDate = (date, offset) => {
    const value = new Date(`${date}T00:00:00Z`);
    value.setUTCDate(value.getUTCDate() + offset);
    return value.toISOString().slice(0, 10);
  };
  const boundaries = new Set([from]);
  for (const plan of state.plans ?? []) {
    const start = revisionForPlan(state, plan).from;
    if (start > plan.end || plan.end < from || start > to) continue;
    if (start > from) boundaries.add(start);
    if (plan.end < to) boundaries.add(nextDate(plan.end, 1));
  }
  const starts = [...boundaries].sort();
  const ranges = [];
  for (const section of ["schedule", "workouts", "diet"]) {
    let previous;
    for (const [index, start] of starts.entries()) {
      const plan = planForDate(state, start, section);
      if (!plan) {
        previous = undefined;
        continue;
      }
      const end = starts[index + 1] ? nextDate(starts[index + 1], -1) : to;
      if (previous?.planId === plan.id) {
        previous.to = end;
      } else {
        previous = { section, planId: plan.id, from: start, to: end };
        ranges.push(previous);
      }
    }
  }
  return ranges;
}
