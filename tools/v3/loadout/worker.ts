// A loadout-sweep worker (sweep.ts forks one a core): takes jobs over IPC,
// plays each (play.ts) and sends the run back.

import { playLoadout, type LoadoutJob } from './play';

type Msg = { id: number; job: LoadoutJob } | { stop: true };

process.on('message', (m: Msg) => {
  if ('stop' in m) process.exit(0);
  try {
    process.send!({ id: m.id, run: playLoadout(m.job) });
  } catch (e) {
    process.send!({ id: m.id, error: (e as Error).stack ?? String(e) });
  }
});
process.send!({ ready: true });
