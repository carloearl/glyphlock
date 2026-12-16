const line = (speaker, text, camera = 'window') => ({ speaker, text, camera });
const job = (speaker, text, task, camera = 'desk') => ({ speaker, text, task, camera });

export const REELS = [
  {
    id: 'noon',
    place: 'Corona Watch',
    title: 'The minute the sun stopped',
    time: '12:03 · Day zero',
    plate: 'corona-watch',
    beats: [
      line(
        'Tovan Reed · rail crew',
        'Someone left a lunch tin on the weather mast again. Catch the last car and I’ll hand it back.',
      ),
      job(
        'Ione Rill · infirmary',
        'Watch, this is Ione. The nursery lift is running backwards. Get me on the rail frequency. It ends in four.',
        'tune',
      ),
      line(
        'Corona Watch · station recorder',
        '12:04. The shadow crosses the valley east to west. The sun stays where it is. The station clock loses its next tick.',
        'blackout',
      ),
      job(
        'Tovan Reed',
        'Watch, the orange service car is still moving. Tap its roof beacon so I can match the brake line to the right car.',
        'sight',
        'track',
      ),
      job(
        'Tovan Reed',
        'The cars are rolling. Ione has patients on a lift. I’ve got a hand brake. You have one live feeder. Pick one.',
        'choice',
        'breaker',
      ),
      line(
        'Ione Rill',
        'Eight cars made Meridian. The rescue band is still calling one name. Ada, conductor of car nine.',
        'aftermath',
      ),
    ],
  },
  {
    id: 'ledger',
    place: 'Ashfall Basin',
    title: 'The blank carriage',
    time: 'Day two · Freight exchange',
    plate: 'ashfall',
    beats: [
      line(
        'Tovan Reed',
        'Nine passenger cars went into that furnace tunnel. I coupled them myself. The ledger only lists eight.',
      ),
      job(
        'Tovan Reed',
        'Listen to the axle counter. Cars one through eight weigh empty. The last set of wheels is carrying people.',
        'ledger',
      ),
      line(
        'Ione Rill',
        'There. The missing car was uncoupled on purpose. Its recorder went north to Frostline.',
        'aftermath',
      ),
    ],
  },
  {
    id: 'archive',
    place: 'Frostline Ridge',
    title: 'A voice on both ends',
    time: 'Day four · Listening post',
    plate: 'frostline',
    beats: [
      line(
        'Ione Rill',
        'That’s my voice on the recorder. I never worked this ridge. Play the breath before the first word.',
      ),
      job(
        'Station recorder',
        'The copy repeats exactly. A person takes a different breath each time. Find the living channel.',
        'listen',
      ),
      line(
        'Unknown passenger',
        'Tell Ione her boys are with me. We can hear water over the ceiling. Please come down here.',
        'aftermath',
      ),
    ],
  },
  {
    id: 'hatch',
    place: 'Violet Mire',
    title: 'Knock on the underside',
    time: 'Day six · Shelter 8',
    plate: 'mire',
    beats: [
      line('Ione Rill', 'I used to knock three times on their bedroom door. Listen. They still know it.'),
      job(
        'Tovan Reed',
        'The hatch has a manual release. Knock three times. They have to let go of the handle inside.',
        'knock',
      ),
      line(
        'Ione Rill',
        'I have their hands. Count the rest of them onto the train. Tovan, save the front seat for the driver.',
        'aftermath',
      ),
    ],
  },
  {
    id: 'crown',
    place: 'Gilded Dunes',
    title: 'The return ticket',
    time: 'Day seven · Crown line',
    plate: 'dunes',
    beats: [
      line(
        'Tovan Reed',
        'All that glass is melted rail. Every train they stole ended here. Ours still has a way back.',
      ),
      job(
        'Ione Rill',
        'The crown is answering its own distress calls. Feed it the empty recording so the real train can cross.',
        'splice',
      ),
      line(
        'Tovan Reed',
        'The signal took. Get to the crown receiver before it hears the wheels again.',
        'aftermath',
      ),
    ],
  },
  {
    id: 'home',
    place: 'Corona Watch',
    title: 'One minute later',
    time: '12:05 · Return service',
    plate: 'corona-watch',
    beats: [
      line(
        'Corona Watch · station recorder',
        '12:05. For the first time in seven days the valley casts two different shadows.',
      ),
      line('Ione Rill', 'Everyone on the ledger is here. And the ones Ada left off it. My boys are asking if you’ll ride back with them.', 'aftermath'),
      line(
        'Tovan Reed',
        'Found your lunch tin. There’s a second call coming in from across the ridge. We can catch it after we eat.',
        'desk',
      ),
    ],
  },
];

export const TUNING = ['119.8', '120.1', '120.4', '120.7'];
export const TASKS = {
  ledger: {
    options: ['Car 1', 'Car 8', 'Car 9'],
    correct: 2,
    hint: 'Eight empty cars. Inspect the ninth axle record.',
  },
  listen: {
    options: ['Loop A · 1.00 s / 1.00 s', 'Loop B · 0.91 s / 1.18 s'],
    correct: 1,
    hint: 'The living voice changes between breaths.',
  },
  splice: {
    options: ['Route passenger band', 'Route empty recording'],
    correct: 1,
    hint: 'Keep the passenger channel private.',
  },
};
export const originReply = {
  rill: 'The lift lights come back. Ione gets every patient off. Outside, Tovan’s hand brake screams all the way down the grade.',
  tovan:
    'The last car stops a wheel’s width from the break. In the dark, Ione carries the last patient down four flights.',
};

export function dueReel(p) {
  if (p.battle) return null;
  const index = Math.min(5, Math.floor(p.cleared / 2));
  return p.story?.seen?.includes(REELS[index].id) ? null : REELS[index];
}

export function advanceReel(p, id, step, answer) {
  const reel = dueReel(p);
  if (!reel || reel.id !== id) return p;
  const state = p.story || {};
  const actual = state.reel === id ? state.step : 0;
  if (step !== actual || !reel.beats[step]) return p;
  const task = reel.beats[step].task;
  if (
    (task === 'tune' && answer !== 2) ||
    (task === 'knock' && answer !== 3) ||
    (task === 'sight' && answer !== 'car') ||
    (task === 'choice' && !['rill', 'tovan'].includes(answer)) ||
    (TASKS[task] && answer !== TASKS[task].correct)
  )
    return p;
  const story = { ...state, reel: id, step: step + 1 };
  let mods = p.mods;
  if (task === 'choice') {
    story.choice = answer;
    mods = { ...mods, [answer]: Math.min(3, (mods[answer] || 0) + 1) };
  }
  if (story.step === reel.beats.length) {
    story.seen = [...(state.seen || []), id];
    story.step = 0;
    story.reel = null;
  }
  return { ...p, story, mods };
}

export const FIELD_JOBS = [
  { name: 'Recover the brake recorder', item: 'brake recorder', returnTo: 'Watch transmitter' },
  { name: 'Steal the ninth manifest', item: 'freight manifest', returnTo: 'rail uplink' },
  { name: 'Recover the voice spool', item: 'voice spool', returnTo: 'ridge transmitter' },
  { name: 'Carry the shelter battery', item: 'reserve battery', returnTo: 'shelter hatch' },
  { name: 'Return the pilot key', item: 'pilot key', returnTo: 'passenger car' },
];
export function creditFieldJob(p, world) {
  if (
    !p ||
    p.battle ||
    world < 1 ||
    world > FIELD_JOBS.length ||
    world !== Math.floor(p.cleared / 2) + 1 ||
    p.fieldJobs?.[world]
  )
    return p;
  return { ...p, fieldJobs: { ...p.fieldJobs, [world]: true }, salvage: p.salvage + 2 };
}
