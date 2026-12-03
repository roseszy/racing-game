// Senja Grand Prix — every tuning number, car, track and colour in one place.
// The playfield is a fixed 1280x720 logical screen; the world is a large top-down
// map and the camera follows the player's car, so no rule below depends on the
// window size. All art is drawn in code (canvas shapes); there are no image files.

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Logical screen size the renderer paints; CSS scales it to the window. */
export const VIEW = { width: 1280, height: 720 };

/** Laps in a race. */
export const LAPS = 3;

/** Nitro boost, v3: three charges a race, each a short burst of extra top
 * speed and acceleration. Shift (either one) fires it; the AI fires its own
 * on the straights when it is behind. */
export const NITRO_CHARGES = 3;
export const NITRO_SECONDS = 1.8;
export const NITRO_TOP_MULT = 1.35;
export const NITRO_ACCEL_MULT = 1.5;
export const NITRO_COOLDOWN = 8;
/** The speed a car needs before nitro will fire — no launching from a standstill. */
export const NITRO_MIN_SPEED = 120;

/** Slipstream, v4: tucking in directly behind a rival (30–260 px ahead, in
 * the same lane) cuts the drag — a little more top speed and acceleration
 * while you sit in their wake. The HUD shows SLIPSTREAM while it is live. */
export const SLIP_GAP_MIN = 30;
export const SLIP_GAP_MAX = 260;
export const SLIP_LANE_HALF = 70;
export const SLIP_TOP_MULT = 1.08;
export const SLIP_ACCEL_MULT = 1.15;

/** Drift boost, v4: holding the handbrake through a corner charges a meter
 * (full in 1.2 s of drifting); releasing with at least a third of a charge
 * fires a 1.2 s burst. The meter lives in the nitro panel; the burst is its
 * own message, not nitro's. */
export const DRIFT_CHARGE_SECONDS = 1.2;
export const DRIFT_BOOST_MIN = 0.35;
export const DRIFT_BOOST_SECONDS = 1.2;
export const DRIFT_BOOST_TOP_MULT = 1.22;
export const DRIFT_BOOST_ACCEL_MULT = 1.25;

/** Rain, v4: Bukit Angin races in the wet — grip drops 20%, the road
 * shines, rain streaks cross the screen. The same physics runs for the AI. */
export const RAIN_GRIP_MULT = 0.8;

/** Cars in a race, player included. */
export const FIELD_SIZE = 6;

/** Half the drivable width of the road, in world pixels. */
export const HALF_WIDTH = 74;

/** How far a car may stray past the road edge before the wall pushes it back. */
export const RUNOFF = 30;

export const PALETTE = {
  grass: '#7fae4e',
  grassDark: '#74a245',
  sand: '#e8c98a',
  asphalt: '#3a3f4a',
  asphaltEdge: '#2c303a',
  kerbRed: '#d8443c',
  kerbWhite: '#f2ede2',
  lineWhite: '#f5f2e8',
  startBlack: '#1c1e24',
  startWhite: '#f5f2e8',
  tyre: '#22242a',
  tree: '#3f7d3a',
  treeDark: '#356b31',
  grandstand: '#8a5a3b',
  board: '#f2ede2',
  hudPanel: 'rgba(12, 14, 20, 0.72)',
  hudText: '#f5f2e8',
  hudMuted: '#c9c2ae',
  hudAccent: '#ffb03a',
  sky: '#ff9e57',
  // v2 track identities: each place gets its own ground and dressing.
  beach: '#ecd9a0',
  sea: '#3f9db8',
  townGround: '#3d424e',
  townGroundDark: '#363b47',
  hillGrass: '#5d8f43',
  hillDark: '#4a7a36',
  rock: '#8a8f98',
  rockDark: '#6e737c',
  palm: '#3f9d4e',
  pine: '#2c5e2e',
  pineDark: '#224d24',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where best laps and race times are kept between visits (this browser only). */
export const BEST_KEY_PREFIX = 'senja-grand-prix.best.';

/**
 * The three cars. Handling is real: top speed, acceleration, grip and steering
 * all differ, so each car drives differently and each suits a different track.
 */
export const CARS = [
  {
    id: 'komodo',
    name: 'Komodo GT',
    driver: 'Raka',
    color: '#e5382e',
    dark: '#8f1d16',
    light: '#ff7a6e',
    number: '07',
    // Balanced: the car Raka rebuilt with his father. Quick everywhere, best nowhere.
    topSpeed: 640,
    accel: 430,
    brake: 760,
    grip: 3.4,
    steer: 2.75,
    desc: 'Seimbang — cepat di mana saja',
  },
  {
    id: 'elang',
    name: 'Elang S',
    driver: 'Sinta',
    color: '#2e7de3',
    dark: '#174a8f',
    light: '#7ab8ff',
    number: '22',
    // Fastest on the straights, laziest in the corners: brake early or miss the turn.
    topSpeed: 715,
    accel: 380,
    brake: 700,
    grip: 2.9,
    steer: 2.45,
    desc: 'Top speed tertinggi, tikungan malas',
  },
  {
    id: 'kancil',
    name: 'Kancil R',
    driver: 'Bimo',
    color: '#f2b705',
    dark: '#8f6a00',
    light: '#ffe066',
    number: '13',
    // Darts out of corners and turns on a coin, but runs out of legs on the straights.
    topSpeed: 590,
    accel: 520,
    brake: 820,
    grip: 4.1,
    steer: 3.15,
    desc: 'Akselerasi kilat, lincah di tikungan',
  },
  {
    id: 'garuda',
    name: 'Garuda X',
    driver: 'Nadia',
    color: '#9b6dd6',
    dark: '#5b2d8f',
    light: '#c9a7f5',
    number: '88',
    // v4: wild in the corners and quick on the straights — the drift car.
    // Low grip means the tail steps out easily, so it charges the drift
    // boost meter faster than any other car, but it punishes a missed brake.
    topSpeed: 680,
    accel: 400,
    brake: 720,
    grip: 2.6,
    steer: 3.0,
    desc: 'Liar di tikungan — raja drift',
  },
];

/**
 * The three tracks. Each is a closed loop of control points; track.js smooths
 * them into a Catmull-Rom spline and resamples it into an even-spaced centreline.
 * Coordinates are world pixels; the world is about 4200 x 3000.
 */
export const TRACKS = [
  {
    id: 'senja',
    name: 'Sirkuit Senja',
    place: 'Karang Senja — pantai',
    // A coastal loop: long beach straight, a sweeping S, then a tight hairpin
    // before the pits. The hairpin is where races are won.
    points: [
      [700, 2350], [1750, 2500], [2900, 2450], [3600, 2050], [3750, 1400],
      [3300, 900], [2600, 750], [2100, 1050], [1650, 850], [1050, 700],
      [550, 1050], [450, 1750],
    ],
    decor: 'coast',
    desc: 'Pantai, tikungan S, hairpin',
  },
  {
    id: 'pasar',
    name: 'Pasar Malam Oval',
    place: 'Pasar Malam — kota',
    // A fast rounded oval with a chicane cut into the back straight: flat out
    // everywhere except one place where you must lift.
    points: [
      [800, 2200], [2200, 2350], [3400, 2100], [3700, 1400], [3200, 800],
      [2400, 700], [1900, 950], [1500, 700], [800, 850],
    ],
    decor: 'town',
    desc: 'Oval cepat + chicane',
  },
  {
    id: 'bukit',
    name: 'Bukit Angin',
    place: 'Bukit Angin — pegunungan',
    // A twisty mountain loop: almost no straight longer than a breath, so the
    // nimble car shines and the fast car must brake early, every corner.
    points: [
      [900, 2000], [1600, 2400], [2400, 2250], [3100, 2500], [3600, 2000],
      [3400, 1300], [3700, 700], [2900, 600], [2300, 1000], [1700, 650],
      [1000, 800], [650, 1400],
    ],
    decor: 'hills',
    weather: 'rain',
    desc: 'Berliku — hujan, grip rendah',
  },
];

/** The AI field: five rivals with names, cars and skill (0..1). */
export const RIVALS = [
  { name: 'Sinta', carId: 'elang', skill: 0.96 },
  { name: 'Bimo', carId: 'kancil', skill: 0.94 },
  { name: 'Dewi', carId: 'komodo', skill: 0.9 },
  { name: 'Agus', carId: 'elang', skill: 0.86 },
  { name: 'Laras', carId: 'kancil', skill: 0.82 },
];

/** The story: one sunset, one trophy, one garage on the line. */
export const STORY = {
  title: 'SENJA GRAND PRIX',
  subtitle: "Raka's Last Lap",
  hook: 'Satu matahari terbenam. Satu trofi Piston Emas. Satu bengkel ayah yang harus diselamatkan.',
};
