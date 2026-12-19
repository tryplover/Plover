const DAY = 86400000;
const MIN = 60000;

const TITLES: [string, string[]][] = [
  [
    "Write the intro of my history essay",
    ["Outline three points", "Draft the hook", "Write thesis sentence"],
  ],
  [
    "Fix the login bug",
    ["Reproduce it", "Write a failing test", "Patch the token refresh"],
  ],
  [
    "Read chapter 4 of biology",
    ["Skim headings", "Take notes", "Do review questions"],
  ],
  ["Prepare slides for Friday", ["Collect charts", "Write speaker notes"]],
  ["Clean up the inbox", ["Archive newsletters", "Reply to Sam"]],
  [
    "Study for the stats quiz",
    ["Practice set A", "Practice set B", "Formula sheet"],
  ],
  ["Draft the project proposal", ["Problem statement", "Timeline", "Budget"]],
  ["Edit the essay conclusion", ["Tighten wording", "Check citations"]],
];

type Row = Record<string, unknown>;

interface Cycle {
  taskId: string;
  cycleId: string;
  title: string;
  cycleCount: number;
  daysAgo: number;
  blocks: number;
  steps: string[];
}

function pushBlock(
  sessions: Row[],
  cycle: Cycle,
  block: number,
  start: number,
) {
  const { taskId, cycleId, title, cycleCount, blocks } = cycle;
  let cursor = start;
  const paused = (cycleCount + block) % 4 === 0 ? 3 * MIN : 0;
  const cut = (cycleCount + block) % 7 === 3;
  const len = cut ? 14 * MIN : 25 * MIN;
  sessions.push({
    id: `s${sessions.length}`,
    taskId,
    phase: "work",
    startedAt: cursor,
    endedAt: cursor + len + paused,
    completed: !cut,
    cycleId,
    pausedMs: paused,
    taskTitle: title,
  });
  cursor += len + paused;
  const long = block === 3;
  const skipped = (cycleCount + block) % 5 === 2;
  if (block < blocks - 1 || long) {
    const breakLen = long ? 15 * MIN : 5 * MIN;
    const breakEnd = skipped ? cursor + 2 * MIN : cursor + breakLen;
    sessions.push({
      id: `s${sessions.length}`,
      taskId,
      phase: long ? "longBreak" : "shortBreak",
      startedAt: cursor,
      endedAt: breakEnd,
      completed: !skipped,
      cycleId,
      pausedMs: 0,
      taskTitle: title,
      ...(skipped && { skipped: true }),
    });
    cursor = breakEnd;
  }
  return cursor;
}

function pushCycle(
  out: { tasks: Row[]; sessions: Row[] },
  cycle: Cycle,
  now: number,
  start: number,
) {
  let cursor = start;
  for (let block = 0; block < cycle.blocks; block++) {
    if (cycle.daysAgo === 0 && cursor + 25 * MIN > now) break;
    cursor = pushBlock(out.sessions, cycle, block, cursor);
  }
  out.tasks.push({
    id: cycle.taskId,
    title: cycle.title,
    steps: cycle.steps.map((step, index) => ({
      id: `${cycle.taskId}-${index}`,
      title: step,
      done: true,
    })),
    createdAt: cursor - 3 * 3600000,
    doneAt: cursor,
    parked: null,
    lastActiveAt: cursor,
  });
  return cursor + 90 * MIN;
}

function cyclesOnDay(daysAgo: number) {
  if (daysAgo === 0) return 2;
  return [1, 2, 3, 0, 2, 1, 3][daysAgo % 7] ?? 0;
}

export function seedHistory(now: number) {
  const out: { tasks: Row[]; sessions: Row[] } = { tasks: [], sessions: [] };
  const { tasks, sessions } = out;
  let cycleCount = 0;
  const today0 = new Date(now);
  today0.setHours(0, 0, 0, 0);
  for (let daysAgo = 13; daysAgo >= 0; daysAgo--) {
    const day = today0.getTime() - daysAgo * DAY;
    let cursor = day + (9 + (daysAgo % 3)) * 60 * MIN;
    for (let cycle = 0; cycle < cyclesOnDay(daysAgo); cycle++) {
      const [title, steps] = TITLES[cycleCount % TITLES.length] as [
        string,
        string[],
      ];
      cycleCount++;
      const details: Cycle = {
        taskId: "task-" + cycleCount,
        cycleId: "cycle-" + cycleCount,
        title,
        cycleCount,
        daysAgo,
        blocks: 2 + ((cycleCount + daysAgo) % 3),
        steps,
      };
      cursor = pushCycle(out, details, now, cursor);
    }
  }
  const openStart = now - 6 * 3600000;
  [
    [0, 25 * MIN, true],
    [40 * MIN, 25 * MIN, true],
    [80 * MIN, 14 * MIN, false],
  ].forEach(([offset, len, completed], index) => {
    sessions.push({
      id: `open-s${index}`,
      taskId: "open-1",
      phase: "work",
      startedAt: openStart + (offset as number),
      endedAt: openStart + (offset as number) + (len as number),
      completed,
      cycleId: "cycle-open",
      pausedMs: 0,
      taskTitle: "Plan next week",
    });
  });
  tasks.push({
    id: "open-1",
    title: "Plan next week",
    steps: [{ id: "o1", title: "List deadlines", done: false }],
    createdAt: now - 3600000,
    doneAt: null,
    parked: null,
    lastActiveAt: Math.max(now - 3600000, today0.getTime()),
  });
  return { tasks, sessions };
}
