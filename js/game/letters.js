// Findable correspondence and one-time rewards for the secret POIs in map.js.
export const LETTERS = [
  {
    id: "wish_for_a_light",
    kind: "bottle",
    location: "lake",
    title: "A Wish for a Light",
    from: "Toby",
    body: `Dear whoever gets this,

I have used my best yellow pencil because a wish ought to look like a light. I wish the old lantern by the sea would come on again. Grandpa Abe says boats used to look for one blink and then two. I tried blinking that way at the pond and a frog blinked back, but it might have been practicing something of its own.

If you see the lantern first, please tell it there is still somebody looking.`,
  },
  {
    id: "abe_first_lamp",
    kind: "bottle",
    location: "lake",
    title: "The First Lamp",
    from: "Grandpa Abe",
    body: `Toby,

Your bottle never made it past the duckweed. I brought it in with my landing net and put it back for you to have a second go. Here is a story to keep it company. When I was your size, Ada kept the light and Robin drew charts. She knew all the things fog could hide. He knew all the ways you could go home. Every first frost they put a lamp in the inn window, too, for the ones who had already made it ashore.`,
  },
  {
    id: "robin_rowboat_chart",
    kind: "bottle",
    location: "forestLake",
    title: "The Boat That Stayed",
    from: "Robin, village mapmaker",
    body: `Ada,

The little boat has finally found a place it likes better than the landing. I could see the tips of the oars through the water this morning, as neatly crossed as if someone had put them away. The brass compass underneath their bench never did point quite north. It always swung a little toward the warmth of your hand. I sketched where to look. Mind the slick boards if you go, and leave the boat to the perch. They were there first this spring.`,
    treasure: {
      secretId: "secret_sunken_boat",
      hint: "At the lake's northwest rim, find the landing the pines forgot. The boat with no wake keeps its course beneath the last board.",
    },
  },
  {
    id: "ada_river_thread",
    kind: "bottle",
    location: "river",
    title: "Red Thread",
    from: "Ada, lantern keeper",
    body: `Robin,

I walked from River Camp to Spray Rock with a bit of red thread tied around one finger so I would remember what to tell you. By the time I reached the falls I had remembered nine things, including the kettle and a leak in my left boot. The tenth was the important one. The lantern's three flashes were your doing. I only ever lit the wick. The rhythm was the sound you made on the door when you came home with your arms full of wood.`,
  },
  {
    id: "toll_in_biscuits",
    kind: "bottle",
    location: "forestRiver",
    title: "The Toll Is Two Biscuits",
    from: "Pip",
    body: `To the troll who lives under the creek bridge,

Toby tells me you take payment in biscuits. I left two in the jar on Tuesday and there were three copper coins in it on Wednesday. That's a generous rate, even for my good oat biscuits. It was kind of you to tuck one coin under the lid for the next person who finds it. If you see Rowan, ask whether the small pawprints on the bank are yours. I would like to know what size slippers to make.`,
  },
  {
    id: "lark_falls_mark",
    kind: "ancient",
    location: "mountainLake",
    title: "Where the Tarn Rings",
    from: "Lark of the Upper Water",
    body: `Iven,

The high water rang like a bowl when the ice broke. Three echoes reached the flat rock below the falls. I cut three marks on the wall behind the water, where the stone stays dry, so you can count them with a thumb if you come in winter. Leave a little room by the fire for your boots. Last year you set them so close that their soles curled, and we had to walk home with reeds tied around your feet. I still have the reeds.`,
    treasure: {
      secretId: "secret_falls_cave",
      hint: "Start where Spray Rock wears its raincoat. Seek the dry wall behind the door that never stops falling.",
    },
  },
  {
    id: "robin_dune_chart",
    kind: "bottle",
    location: "sea",
    title: "A Small Ship in the Sand",
    from: "Robin, village mapmaker",
    body: `Ada,

You asked for a boat that could never go out in a storm. I made you one with a blue hull, and it fits through the neck of a bottle if you fold the mast just so. I hid it inland of the coast road in a little wooden box. If the dune has changed shape again, look on the dry side between the kiosk and the old pier. Take a spoon. If you bring a shovel, Gus will ask which of his boats you mean to dig up.`,
    treasure: {
      secretId: "secret_treasure_dig",
      hint: "West of the docks, walk the shore road until the old pier is ahead and the kiosk behind. Dig where the sand climbs, on the side the tide can't lick.",
    },
  },
  {
    id: "ada_storm_supper",
    kind: "bottle",
    location: "offshore",
    title: "Supper in the Fog",
    from: "Ada, lantern keeper",
    body: `Robin,

I put the lamp out early tonight. Before you worry, every boat was in, including the one Gus insists can find the pier by smell. Martha sent soup and I ate it on the lantern steps, listening to the fog drip off the railing. Far out, something breathed three times. It could have been a whale. I said good night anyway, on the chance that it was someone who had spent all day trying to find words and would be glad to hear two easy ones.`,
  },
  {
    id: "gus_light_returned",
    kind: "bottle",
    location: "offshore",
    title: "A Lamp for the Inn",
    from: "Gus",
    body: `Martha,

I found Ada's old lantern glass in a crate. It has a crack that makes the light fall in three strips. I always blamed the mechanism for that, and now I find it was a bit of broken glass doing the work of a whole lighthouse. Would you keep it in your window this winter? Toby can be in charge of lighting it if someone holds the match. I'll stand out by the pier and count the stripes, the way Ada used to count our boats.`,
  },
  {
    id: "iven_deep_reply",
    kind: "ancient",
    location: "trench",
    title: "A Reply from the Deep",
    from: "Iven of the Lower Water",
    body: `Lark,

I heard your three knocks in the bronze when we were beyond sight of land. Tern says it was the spoon hitting the kettle in the swell. It was a good kettle and made very convincing sounds, so I have put it on the other side of the boat to be fair. When the sea goes clear I can see the peaks laid out in it like a map. I follow the one with water falling from its shoulder and know exactly where my cold boots belong.`,
  },
  {
    id: "journal_at_skyfall",
    kind: "bottle",
    location: "river",
    title: "Three Marks in the Cave",
    from: "Robin's angling journal",
    body: `Put the creel down in a dry niche and made a charcoal rubbing of the three cuts in the cave wall. Ada will want to see it. She thinks the blinks in the lantern are older than the lantern itself. I wonder if someone who lived here before us sat behind this water and used it to practice signaling to the sea. My fingers went numb while I drew. Someone had left a shelf in the rock just wide enough for a kettle.`,
  },
  {
    id: "hermit_cove_note",
    kind: "bottle",
    location: "sea",
    title: "Cargo for a Bad Day",
    from: "The tide-pool hermit",
    body: `Ada found me sleeping in the wreck when I first came here. She brought a blanket and asked me to keep an eye on a crate tucked against the hull. I thought it must be contraband. Years later, when rain took our roof, she told me to open it. Inside were buttons, kindling, a letter from home, and six pairs of dry socks. I moved east for the company of the crabs. I left the crate out west in case another traveler has need of it.`,
    treasure: {
      secretId: "secret_smugglers_cove",
      hint: "Follow the coast west past the pier where Gus mends nets. Where the trail ends, knock on the boat that has lost its sea.",
    },
  },
];

export const SECRETS = [
  { id: "secret_falls_cave", type: "waterfall", reward: { letterId: "journal_at_skyfall", text: "An angler's journal rests in a dry niche beside three old cuts in the rock." } },
  { id: "secret_hollow_stump", type: "stump", reward: { cosmetic: { id: "golden_lure", name: "Golden Lure" }, text: "Under a layer of acorn hats, a golden lure catches the light." } },
  { id: "secret_troll_nook", type: "bridge", reward: { coins: 45, text: "The jar says TROLL TOLL. There are biscuit crumbs around the lid." } },
  { id: "secret_treasure_dig", type: "dig", needs: { letterId: "robin_dune_chart" }, reward: { cosmetic: { id: "ship_in_bottle", name: "Ship in a Bottle" }, text: "A little blue ship sits at anchor inside a bottle, snug in Robin's wooden box." } },
  { id: "secret_smugglers_cove", type: "wreck", reward: { coins: 180, cosmetic: { id: "cedar_crate", name: "Seafarer's Cedar Crate" }, text: "The crate still smells of cedar. A stack of coins is wrapped in one of Ada's spare socks." } },
  { id: "secret_stone_circle", type: "rock", reward: { cosmetic: { id: "moon_pebble", name: "Moon Pebble" }, text: "A white pebble sits in a shallow carving shaped like a full moon." } },
  { id: "secret_old_mine", type: "mine", reward: { cosmetic: { id: "fossil_fish", name: "Fossil Fish" }, text: "A fish with tiny ribs is pressed into a loose slab beside the boarded door." } },
  { id: "secret_sunken_boat", type: "wreck", reward: { cosmetic: { id: "old_compass", name: "Old Compass" }, text: "The old needle quivers in your palm. Two small perch stay behind to mind the boat." } },
  { id: "secret_tidepools", type: "tidepool", reward: { letterId: "hermit_cove_note", text: "A bottle lies between two tide pools. A crab picks its way off the cork." } },
  { id: "secret_fairy_ring", type: "mushroom", reward: { cosmetic: { id: "glowcap_lantern", name: "Glowcap Lantern" }, text: "Someone left a little lantern by the ring. A wooden mushroom is carved into its handle." } },
  { id: "secret_owl_hollow", type: "tree", reward: { coins: 65, text: "An owl hoots from the hollow oak. A few coins glint in the fork below its perch." } },
];

// Letters given by secrets sit in the same collection as the fished ones.
const secretLetterIds = new Set(SECRETS.map(secret => secret.reward.letterId).filter(Boolean));
const rollChances = new Map([
  ["lake", 0.015], ["forestLake", 0.016], ["river", 0.016], ["forestRiver", 0.018], ["mountainLake", 0.018],
  ["sea", 0.025], ["offshore", 0.028], ["trench", 0.028],
]);

// These fields are saved as ID arrays. Live callers can also pass a Set.
function hasId(ids, id) {
  return ids instanceof Set ? ids.has(id) : Array.isArray(ids) && ids.includes(id);
}

// Roll once per landed cast. The optional multiplier gives callers an explicit letter-only tuning knob.
export function letterRollChance(location, stats) {
  const multiplier = stats?.letterChanceMult;
  const chance = rollChances.get(location) ?? 0;
  return Number.isFinite(multiplier) ? Math.min(1, Math.max(0, chance * multiplier)) : chance;
}

export function pickLetter(rng, location, foundIds) {
  const eligible = LETTERS.filter(letter =>
    letter.location === location && !secretLetterIds.has(letter.id) && !hasId(foundIds, letter.id));
  return eligible.length ? rng.pick(eligible) : null;
}

export function secretAvailable(secret, state) {
  if (!secret || hasId(state?.secretsFound, secret.id)) return false;
  const letterId = secret.needs?.letterId;
  return !letterId || hasId(state?.letters, letterId);
}
