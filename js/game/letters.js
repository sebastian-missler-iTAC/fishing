import { MAP } from "./map.js";
import { MINE_SPOTS } from "./mine.js";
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
  {
    id: "miners_journal",
    kind: "journal",
    location: "mine",
    title: "The Last Page of the Shift Book",
    from: "Old Tam, shift boss",
    body: `Day I stopped counting.

The seam ran dry and the lads went up for good, but I stayed to finish the book and eat my supper by the water. Here is something I never wrote down for the foreman. Down in the black lake lives a carp as pale as a candle stub and as blind as the rock. He has no use for eyes, so he comes up for whatever carries a light.

Only in the dead of night, and only when the full moon is up above us. I cannot see the moon from here, but the water can. It goes quiet and silver, and he rises. Take a good rod and a patient hand. He hides himself in silt the moment he feels the line, the same way he hides from everything else.

I called him the Ghost. He never once took my bread. Be kinder to him than I was clever.`,
    clues: [{ speciesId: "legend_ghost_carp", facts: ["time", "moon", "need"] }],
  },
  // Letters that teach clues about the legends and myths of their water (see clues.js).
  {
    id: "abe_whiskers_logbook",
    kind: "bottle",
    location: "lake",
    title: "A Page From the Logbook",
    from: "Grandpa Abe",
    body: `Toby,

You asked about the old whiskered fellow under the pier. Eleven winters I tried for him in daylight and got a nibble from a boot. He keeps late hours. Wait until the lamps burn low and the night is nearly spent. Come with a decent rod and a stout line, not the little ones you tie to a stick. He doesn't bite so much as consider you.`,
    clues: [{ speciesId: "legend_old_whiskers", facts: ["time", "gear"] }],
  },
  {
    id: "toby_glass_koi",
    kind: "bottle",
    location: "lake",
    title: "The Glass Fish",
    from: "Toby",
    body: `To anybody with a pond,

I saw a koi made of window glass! It was right at first light and I was supposed to be asleep. Grandpa Abe says it only shows up to someone who has met every other fish in the pond, because it is shy and wants references. I have met five. Is there a fish whose job is to be the sixth?`,
    clues: [{ speciesId: "myth_crystal_koi", facts: ["water", "time", "need"] }],
  },
  {
    id: "robin_crown_sketch",
    kind: "bottle",
    location: "forestLake",
    title: "A Crown in Autumn Colors",
    from: "Robin, village mapmaker",
    body: `Ada,

I tried to draw the lake's old crown from memory and ran out of orange. It shows itself early, only in the first pale hour of the day, and a toy rod will not turn its head. Bring the springy fiberglass one, at the least. I have drawn the crown on every margin of this page, so you will find it even if you cannot find me.`,
    clues: [{ speciesId: "legend_cedar_crown", facts: ["time", "gear"] }],
  },
  {
    id: "ada_ghost_upstream",
    kind: "bottle",
    location: "river",
    title: "A Pale Shape Upstream",
    from: "Ada, lantern keeper",
    body: `Robin,

Something pale ran past the camp in the first mist this morning, going against the current as though the river were the wrong way round. It was gone before I found my spectacles. If anyone means to follow it, they will need a quick reel and a good, strong line. The river does not wait for those who are still untangling.`,
    clues: [{ speciesId: "legend_silver_ghost", facts: ["time", "gear"] }],
  },
  {
    id: "pip_two_heads",
    kind: "bottle",
    location: "river",
    title: "The Trout That Could Not Decide",
    from: "Pip",
    body: `Dear river,

Toby swears he saw a trout with two heads arguing about which way to swim. It happened at noon, exactly, when my shadow was smallest. He says it only turns up for those who have already caught every ordinary river fish. I suspect it checks a list. I have left half a biscuit on the bank, in case it can decide on that.`,
    clues: [{ speciesId: "myth_two_headed_trout", facts: ["time", "need"] }],
  },
  {
    id: "rowan_warden_leaves",
    kind: "bottle",
    location: "forestRiver",
    title: "Leaves That Swim Upstream",
    from: "Rowan",
    body: `Field notes, creek:

Dusk, the second half of it. I noticed long green leaves moving against the current and thought nothing of it until they blinked. Whoever the Warden is, it clearly guards the willow bend and does not much like being hurried. A quick reel is the only thing that kept pace with it in my notebook. The rest of the page is just me, sitting very still.`,
    clues: [{ speciesId: "legend_willow_warden", facts: ["water", "time", "gear"] }],
  },
  {
    id: "lark_tarn_bell",
    kind: "ancient",
    location: "mountainLake",
    title: "The Bell Under the Ice",
    from: "Lark of the Upper Water",
    body: `Iven,

When the night is young the lake rings softly, once, twice, like a bowl struck by a finger wet with snow. That is the hour to cast, early, before the cold settles in. Use braided line: the plain kind snaps and the bell does not forgive. Whatever answers my knock down there has been waiting a very long time.`,
    clues: [{ speciesId: "legend_bell_of_the_tarn", facts: ["time", "gear"] }],
  },
  {
    id: "gus_coral_queen",
    kind: "bottle",
    location: "sea",
    title: "The Queen at Sunset",
    from: "Gus",
    body: `Martha,

Don't laugh. When the sun paints the old pier orange, just at the middle of dusk, a big red shape comes up out of the reef to look at who is fishing. I call her the Queen. She has no patience for starter gear, and you will need a real rod and a strong, braided line. I've nodded to her for thirty years and she has nodded back twice.`,
    clues: [{ speciesId: "legend_coral_queen", facts: ["time", "gear"] }],
  },
  {
    id: "kai_moonglow",
    kind: "bottle",
    location: "sea",
    title: "Something Glows Back",
    from: "Kai",
    body: `To the beach kiosk's biggest fan,

On the night of the full moon, deep in the night, the water in front of the kiosk glows back. Not like a lantern. Like a pale thought. It happens only then. I tried again the next night and the sea just looked like the sea, a bit embarrassed. Bring a decent line. Leave the umbrella at home.`,
    clues: [{ speciesId: "myth_moonglow", facts: ["moon", "time"] }],
  },
  {
    id: "gus_island_turtle",
    kind: "bottle",
    location: "sea",
    title: "The Island That Swims",
    from: "Gus",
    body: `Whoever finds this,

Every sailor tells it: one of the small islands moves. I've watched it at midday, a little before the sun is highest, and it comes close to shore for anglers who have seen thirty kinds of creature in their lives. Fewer than that and it takes you for a rock, and rocks are not worth stopping for.`,
    clues: [{ speciesId: "myth_island_turtle", facts: ["time", "need"] }],
  },
  {
    id: "olsen_abyssal_chart",
    kind: "bottle",
    location: "offshore",
    title: "Where the Chart Goes Blank",
    from: "Captain Olsen",
    body: `To the crew,

The chart goes blank where the king lives, so I drew him in. He comes early in the night, far out, and only to a master's rod, reel and line. Anything lighter and he hands you back a bare hook with what I choose to read as courtesy. Bring a full set of the best, and bring a friend who can count.`,
    clues: [{ speciesId: "legend_abyssal_king", facts: ["time", "gear"] }],
  },
  {
    id: "ada_ghost_ship",
    kind: "bottle",
    location: "offshore",
    title: "A Sail That Isn't",
    from: "Ada, lantern keeper",
    body: `Robin,

On a night with no moon at all I saw a sail cut through the dark, far out and late. No ship, no wake. Gus says it's a fish that borrows the look of a ship, and only on the blackest nights. I wrote it down and then I blew out the lamp so as not to scare it.`,
    clues: [{ speciesId: "myth_ghost_ship_fish", facts: ["moon", "time"] }],
  },
  {
    id: "olsen_serpent_face",
    kind: "bottle",
    location: "offshore",
    title: "A Wave With a Face",
    from: "Captain Olsen",
    body: `Log, late dusk:

One of the waves looked back. It was in the last part of the evening, after the light had gone orange and was thinking about going out. I have caught every fish of the open sea by now, and the serpent only shows to those who have. A fast, strong reel, not a toy. Then it was a wave again and I was a man on a boat.`,
    clues: [{ speciesId: "myth_sea_serpent", facts: ["time", "need", "gear"] }],
  },
  {
    id: "iven_aurora",
    kind: "ancient",
    location: "trench",
    title: "Green and Violet",
    from: "Iven of the Lower Water",
    body: `Lark,

At the very start of the day the deep lights up green and violet, as though the aurora had decided to sink for the winter. It happens only at dawn and only for a few breaths. Tern says you need the twilight trick that only the evening and morning fishers know. I haven't learned it. I just watched.`,
    clues: [{ speciesId: "myth_aurora_eel", facts: ["water", "time", "need"] }],
  },
  {
    id: "tern_kraken_ink",
    kind: "ancient",
    location: "trench",
    title: "Ink in the Bronze",
    from: "Tern of the Lower Water",
    body: `Iven,

The oldest thing in the trench keeps to late night and answers only a seasoned angler who has met every fish down here. They carry the finest rod, reel and line the world has, and bring a harpoon besides. I wrote this with its own ink, which does not wash off. Please keep your fingers away from the water.`,
    clues: [{ speciesId: "myth_kraken", facts: ["time", "gear", "need"] }],
  },
  {
    id: "iven_white_whale",
    kind: "ancient",
    location: "trench",
    title: "White in the Storm",
    from: "Iven of the Lower Water",
    body: `Lark,

Last night the storm broke over the trench and out of the black came a whale so white it lit the rain. It rises only in storms, only for someone who has met every giant of the deep, and only with the best tackle and a harpoon in hand. I held onto the rail. It looked at me. I think it was disappointed.`,
    clues: [{ speciesId: "myth_moby_dick", facts: ["weather", "need"] }],
  },
  // Sighting notes: villagers' scraps of paper, found near a picked-up animal on a hunting ground (kind "note", `ground`
  // instead of a water). Every game legend has at least one.
  {
    id: "note_turned_earth",
    kind: "note",
    ground: "woods",
    title: "Turned Earth",
    from: "Hazel",
    body: `Note to self, and to anyone who finds this on the path:

The ground under the big oaks is turned over again, a whole patch the size of my kitchen. Nothing ordinary digs like that. The prints were wider than my hand and one side of every track was pressed deeper, as if he leans.

Whoever he is, he does his digging after dark. By morning there is only the smell of wet earth and a lot of very nervous squirrels.`,
    clues: [{ speciesId: "game_old_one_ear", facts: ["ground", "time"] }],
  },
  {
    id: "note_white_hair",
    kind: "note",
    ground: "woods",
    title: "A Tuft of White Hair",
    from: "Rowan",
    body: `Found on a bramble at the eastern edge of the woods: a tuft of hair, pure white, long as my finger.

It's not a sheep. Sheep don't come this far and they don't smell of heather. My guess is something that crosses over from the Far Bank Heath and back again before anyone is up. I'll put this one in the notebook with a question mark.`,
    clues: [{ speciesId: "game_white_stag", facts: ["ground"] }],
  },
  {
    id: "note_first_light_heather",
    kind: "note",
    ground: "heath",
    title: "First Light on the Heather",
    from: "Grandpa Abe",
    body: `I came out here for the sunrise, not for the deer. But at first light, with not a cloud in the sky, there it was. A stag so pale the heather looked darker around it.

It stood still long enough for me to forget my own name. Then a cloud came over and it was simply gone. If you go looking, go on a clear morning. I don't think it cares for any other kind.`,
    clues: [{ speciesId: "game_white_stag", facts: ["time", "weather"] }],
  },
  {
    id: "note_hay_tally",
    kind: "note",
    ground: "heath",
    title: "The Miller's Tally",
    from: "Otto",
    body: `Hares by the hay bales this week: eleven. Pheasants: four. Foxes: one, very pleased with itself.

And one bird I can't put a name to. Gold and copper, like a coin in the rain. It came up out of the bales and flew west, towards Westmoor and its reeds. I've written it down so nobody can tell me I dreamed it.`,
    clues: [{ speciesId: "game_golden_pheasant", facts: ["ground"] }],
  },
  {
    id: "note_wet_feet",
    kind: "note",
    ground: "marsh",
    title: "Wet Feet",
    from: "Toby",
    body: `I went to the marsh in the fog and got my feet wet (Grandpa knows).

A goose went past me and it was GREY like the fog and it didn't honk at all. Then the fog moved and it wasn't there. I think it IS the fog. Rowan says that isn't how geese work. I'm going back next time it's foggy to prove it.`,
    clues: [{ speciesId: "game_ghost_goose", facts: ["ground", "weather"] }],
  },
  {
    id: "note_reed_edge",
    kind: "note",
    ground: "marsh",
    title: "Reed Edge, Early",
    from: "Rowan",
    body: `Westmoor, dawn, rain on the hood.

At the edge of the reeds: one male pheasant, gold head, copper back, struck me as entirely unbothered by the weather. I think the rain is the point. On dry mornings the marsh is full of people with dogs and he knows it.

Second sighting. I'm allowed to write his name down now. Golden Pheasant.`,
    clues: [{ speciesId: "game_golden_pheasant", facts: ["time", "weather"] }],
  },
  {
    id: "note_scree_watch",
    kind: "note",
    ground: "highlands",
    title: "Up on the Scree",
    from: "Hugo",
    body: `For my own records. Highland Slopes, midday, sun high.

The silverhorn ram stood on the scree above me for a whole minute. He knew exactly where I was. When I stepped forward he stepped back, always the same distance, like we were dancing.

I'm too old for this slope. Whoever goes up next: middle of the day, and don't expect to get close.`,
    clues: [{ speciesId: "game_silverhorn", facts: ["ground", "time"] }],
  },
  {
    id: "note_too_far",
    kind: "note",
    ground: "highlands",
    title: "Too Far for an Arrow",
    from: "Hazel",
    body: `Three arrows, three times short. The old ram watched each one land in the scree and then went back to chewing.

I don't think anybody gets within bow range of him. Hugo keeps a rifle behind the counter for exactly this sort of animal. I'm writing it down so I stop trying.`,
    clues: [{ speciesId: "game_silverhorn", facts: ["weapon"] }],
  },
  {
    id: "note_pale_queen",
    kind: "note",
    ground: "mine",
    title: "Green Coins in the Dark",
    from: "Hugo",
    body: `The Old Mine, a moonless night by the calendar, though down there every hour is a moonless night.

Something followed me from the Bat Gallery to the Den. I never heard it once. My light caught two green coins, low and steady, then they were gone. Pale fur in the beam, white as a candle. The miners wrote about her. The Pale Queen only walks when the moon is new.

Light on her and she thinks twice. Turn your back for too long and she stops thinking. Take the bow.`,
    clues: [{ speciesId: "game_pale_queen", facts: ["ground", "moon"] }],
  },
  // Letters of the two project places (lighthouse keeper's log, Tern Isle nest). They only come from their secret, never from a catch.
  {
    id: "keepers_last_log",
    kind: "journal",
    location: "sea",
    title: "The Keeper's Last Log",
    from: "Marit, keeper of the Skerry Light",
    body: `The lamp is out and the oil is low, but the book wants one more page.

For forty winters I kept this light for ships. What I never wrote down is that the fish kept it too. At dusk the Lantern-eye Pollock come in to the edge of the beam and ride round with it like gulls on a mast. Cast into the lit water, not past it; they will not leave the lamp's reach.

Later, when it is truly dark, the Moonsilver Squid rise. They only come in the dead of night, and they are gone as soon as they have turned silver.

The Beacon Eel is the old one. It keeps its own little lamps along its side and answers only at dusk and night. It is stronger than it looks, so bring a sturdier line than the one you use at the pond.

Whoever lights the lamp again: the book is yours. Look in on it. It likes company.`,
    clues: [
      { speciesId: "lighthouse_lantern_pollock", facts: ["time"] },
      { speciesId: "lighthouse_moonsilver_squid", facts: ["time"] },
      { speciesId: "lighthouse_beacon_eel", facts: ["time", "gear"] },
    ],
  },
  {
    id: "tern_nest_note",
    kind: "bottle",
    location: "sea",
    title: "A Note Under the Eggs",
    from: "A fisher who rested on Tern Isle",
    body: `I built the little hut for a week of quiet and stayed a whole summer. The bench looks out over the bridge's old stones, and the terns came to nest by the driftwood as if I were furniture.

Please do not move the eggs. Sit, watch, and when the light goes soft cast off the isle itself. The warm shallows hold fish nobody sees from the beach: a blue hunter at dawn and midday, a parrot-coloured crunching thing at midday and dusk, and a spiny, tasselled stranger when the lamps come on.

I never learned their names. Perhaps you will.`,
    clues: [
      { speciesId: "sea_bluefin_trevally", facts: ["time"] },
      { speciesId: "sea_rainbow_parrotfish", facts: ["time"] },
      { speciesId: "sea_lionfish", facts: ["time"] },
    ],
  },
  // Messages in bottles that drift on the open sea: found by driving a boat into them (js/game/seaLife.js SEA_FINDS), never fished up.
  {
    id: "sea_bottle_west",
    kind: "bottle",
    location: "offshore",
    title: "Tide Table, Third Page",
    from: "A deckhand called Pim",
    body: `To whoever's boat this bumps into,

The cove has a slow current that runs west after the evening bell. If you let the engine idle and drift with it, you end up in the quiet bay beyond the old pier, where the water goes dark and the bass get strange ideas about hooks.

Do not tell the captain I wrote this on his tide table.`,
  },
  {
    id: "sea_bottle_east",
    kind: "bottle",
    location: "offshore",
    title: "A Sailor's Complaint",
    from: "Cook, of the Gull",
    body: `Dear sea,

Please stop eating my hats. That is the third this month. The first went to a wave, the second to a gull, and the third I swear was taken by a very polite tuna.

If you are reading this, you may keep the hat. Send back the biscuit tin.`,
  },
  {
    id: "sea_bottle_deep",
    kind: "bottle",
    location: "offshore",
    title: "Where the Captain's Bell Rests",
    from: "Captain Marek Voss",
    body: `If this reaches land, then I did a better job at sealing a bottle than at steering a ship.

The Gull went down in the western bay, in water so still you could count the gulls on it. We saved the crew, the crates and the cat. I kept my cap, my log and my bell, and left them with the wreck so the sea has something to ring.

Look for the mast that still stands. Come slowly. She is old and proud.`,
  },
  {
    id: "captains_last_entry",
    kind: "bottle",
    location: "offshore",
    title: "The Captain's Last Entry",
    from: "Captain Marek Voss",
    body: `Log, last entry.

The Gull rides the bottom now and I am content. Forty years on this sea, and the best catch was never a fish: it was an evening in the western bay with the engine off and the lantern lit.

Whoever finds this, the cap is yours. Wear it on the water. It knows the way home.`,
  },
];

/** Letters that float on the open sea (bottle finds): they join the collection by boat only, never by fishing. */
export const SEA_LETTER_IDS = new Set(["sea_bottle_west", "sea_bottle_east", "sea_bottle_deep"]);

export const SECRETS = [
  { id: "secret_falls_cave", type: "waterfall", glint: { x: -2.2, y: 1.5, z: 1.3 }, reward: { letterId: "journal_at_skyfall", text: "An angler's journal rests in a dry niche beside three old cuts in the rock." } },
  { id: "secret_hollow_stump", type: "stump", reward: { cosmetic: { id: "golden_lure", name: "Golden Lure" }, text: "Under a layer of acorn hats, a golden lure catches the light." } },
  { id: "secret_troll_nook", type: "bridge", reward: { coins: 45, text: "The jar says TROLL TOLL. There are biscuit crumbs around the lid." } },
  { id: "secret_treasure_dig", type: "dig", needs: { letterId: "robin_dune_chart" }, reward: { cosmetic: { id: "ship_in_bottle", name: "Ship in a Bottle" }, text: "A little blue ship sits at anchor inside a bottle, snug in Robin's wooden box." } },
  { id: "secret_smugglers_cove", type: "wreck", reward: { coins: 180, cosmetic: { id: "cedar_crate", name: "Seafarer's Cedar Crate" }, text: "The crate still smells of cedar. A stack of coins is wrapped in one of Ada's spare socks." } },
  { id: "secret_stone_circle", type: "rock", reward: { cosmetic: { id: "moon_pebble", name: "Moon Pebble" }, text: "A white pebble sits in a shallow carving shaped like a full moon." } },
  { id: "secret_old_mine", type: "mine", at: { x: 2.3, z: 1.6 }, glint: { x: 2.3, y: 0.75, z: 1.6 }, reward: { cosmetic: { id: "fossil_fish", name: "Fossil Fish" }, text: "A fish with tiny ribs is pressed into a loose slab beside the old mine door." } },
  { id: "secret_sunken_boat", type: "wreck", reward: { cosmetic: { id: "old_compass", name: "Old Compass" }, text: "The old needle quivers in your palm. Two small perch stay behind to mind the boat." } },
  { id: "secret_tidepools", type: "tidepool", reward: { letterId: "hermit_cove_note", text: "A bottle lies between two tide pools. A crab picks its way off the cork." } },
  { id: "secret_fairy_ring", type: "mushroom", reward: { cosmetic: { id: "glowcap_lantern", name: "Glowcap Lantern" }, text: "Someone left a little lantern by the ring. A wooden mushroom is carved into its handle." } },
  { id: "secret_owl_hollow", type: "tree", reward: { coins: 65, text: "An owl hoots from the hollow oak. A few coins glint in the fork below its perch." } },
  { id: "secret_prospector_cache", type: "cache", area: "mine", place: "Old Mine, Lion's Den", reward: { coins: 150, cosmetic: { id: "gold_nugget", name: "Prospector's Nugget" }, text: "Behind a stack of rotten crates, a prospector's tin box still holds a few coins and one fat nugget the size of a thumb." } },
  // Project places. The log has no spot on the map: the finished lighthouse's door is its own interaction (`project` gates it, see secretAvailable).
  { id: "secret_keepers_log", type: "log", project: "lighthouse", place: "Lighthouse, the keeper's log", reward: { coins: 250, letterId: "keepers_last_log", text: "Inside the door, a salt-stiff log book lies open on the keeper's desk, a pencil still in the crease." } },
  { id: "secret_tern_nest", type: "nest", reward: { coins: 120, letterId: "tern_nest_note", text: "Three speckled eggs in a ring of driftwood, and a folded note tucked underneath. The terns circle but do not mind." } },
  { id: "secret_captains_wreck", type: "seawreck", at: { x: 0, z: 3.2 }, reward: { coins: 220, letterId: "captains_last_entry", text: "The Gull's mast still stands out of the water. A brass bell hangs in its rigging, and a captain's cap rests under it, dry as a bone." } },
  { id: "secret_miners_journal", type: "journal", area: "mine", place: "Old Mine, Underground Lake", reward: { letterId: "miners_journal", cosmetic: { id: "miners_hat", name: "Miner's Hat" }, text: "On a ledge across the black water, a miner's hat keeps watch over an open shift book. A lantern still glows beside it." } },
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

// Sighting notes roll once per picked-up animal on a hunting ground.
export const NOTE_CHANCE = 0.12;

/** A sighting note of this hunting ground the player has not found yet, or null (one roll per picked-up animal). */
export function rollNote(rng, ground, foundIds) {
  if (!ground || rng.next() >= NOTE_CHANCE) return null;
  const eligible = LETTERS.filter(letter => letter.kind === "note" && letter.ground === ground && !hasId(foundIds, letter.id));
  return eligible.length ? rng.pick(eligible) : null;
}

export function pickLetter(rng, location, foundIds) {
  const eligible = LETTERS.filter(letter =>
    letter.location === location && !secretLetterIds.has(letter.id) && !SEA_LETTER_IDS.has(letter.id) && !hasId(foundIds, letter.id));
  return eligible.length ? rng.pick(eligible) : null;
}

export function secretAvailable(secret, state) {
  if (!secret || hasId(state?.secretsFound, secret.id)) return false;
  if (secret.project && !state?.projects?.[secret.project]?.done) return false; // a project's own place waits for the finished project
  const letterId = secret.needs?.letterId;
  return !letterId || hasId(state?.letters, letterId);
}

// --- Secret spots on the map -------------------------------------------------------------------------------------
const SECRET_BY_ID = new Map(SECRETS.map(secret => [secret.id, secret]));
export const SECRET_RADIUS = 2.3; // E reaches a spot from this far away
export const SPARKLE_RADIUS = 9; // the glint shows from this far away

/** What E says at each kind of hiding place. */
export const SECRET_LABELS = {
  waterfall: "Step behind the falls", stump: "Reach into the stump", bridge: "Look under the bridge", dig: "Dig here",
  wreck: "Search the wreck", rock: "Look at the stones", mine: "Look at the stone slab", tidepool: "Search the tide pools",
  mushroom: "Look at the mushroom ring", tree: "Peek into the hollow",
  seawreck: "Search the wreck", cache: "Open the prospector's cache", journal: "Read the miner's journal", log: "Open the keeper's log", nest: "Peek at the nest",
};
export const DIG_HINT = "The ground looks disturbed… maybe a map would help.";

/** "open" (can be searched), "blocked" (needs its treasure letter first) or "found". */
export function secretStatus(secret, state) {
  if (hasId(state?.secretsFound, secret.id)) return "found";
  return secretAvailable(secret, state) ? "open" : "blocked";
}

/** Where a secret is: "land" (the overworld, MAP pois) or "mine" (the Old Mine, MINE_SPOTS). */
export const secretArea = secret => secret?.area ?? "land";
const secretSpots = [
  ...MAP.pois.filter(poi => poi.kind === "secret" && SECRET_BY_ID.has(poi.id)),
  ...SECRETS.filter(secret => secret.area === "mine").map(secret => ({ id: secret.id, ...MINE_SPOTS[secret.id] })),
];
/**
 * Where E reaches a secret: the prop's centre, or `secret.at` (a point in the prop's own frame, +z toward the camera) when the thing to
 * take is not at the centre. The mine portal's fossil slab sits beside the door, outside the walled-off opening, so a reachable standing
 * spot exists (the centre is behind the timber and rock colliders).
 */
const secretPoint = (secret, spot) => {
  if (!secret.at) return spot;
  const cos = Math.cos(SECRET_YAW), sin = Math.sin(SECRET_YAW);
  return { x: spot.x + secret.at.x * cos + secret.at.z * sin, z: spot.z - secret.at.x * sin + secret.at.z * cos };
};
export const secretSpot = id => secretSpots.find(spot => spot.id === id) ?? null;

/**
 * Every prop is turned to face the camera (the camera sits at +9/+22 from the player, js/render/scene.js CAMERA_OFFSET), so
 * its front (the owl hollow, the mine door, the chest that pops out) is the side the player sees.
 */
export const SECRET_YAW = Math.atan2(9, 22);

/**
 * Collision circles of each prop in its own frame ([x, z, radius], +z is the front), fitted to the models in
 * js/render/models/treasure.js with a small margin. Radii stay at 0.36 or more so each circle blocks at least the walk-grid
 * cell under its centre. They never change once found, and all stay well inside SECRET_RADIUS (E range).
 */
const SECRET_COLLIDERS = {
  waterfall: [[-0.9, -0.2, 0.8], [0.95, -0.1, 0.75], [0, -0.9, 0.95], [0.2, -0.6, 0.45]],
  stump: [[0, 0, 0.75]],
  bridge: [[0, 0, 0.36], [0.5, -0.3, 0.4], [-0.5, -0.2, 0.36]],
  dig: [[0, 0, 0.55]],
  wreck: [[-0.6, 0, 0.55], [0, 0, 0.55], [0.6, 0, 0.55], [-1.1, 0.5, 0.45], [1.2, -0.6, 0.4]],
  rock: [[0, 0, 0.6], ...Array.from({ length: 5 }, (_, i) => [Math.cos(i * 1.257) * 1.15, Math.sin(i * 1.257) * 1.15, 0.4])],
  // The portal (js/render/projects.js): two posts, a wall of colliders across the 2.4-wide opening (the tunnel is closed until the mine project is done), rock shoulders and the fossil slab.
  // plus the rock mound behind and around the opening (the model's boulders reach about x +-5.5, z -4.5), so you cannot walk through the mountain
  mine: [[-1.6, 0, 0.55], [1.6, 0, 0.55], [-0.9, 0, 0.45], [-0.3, 0, 0.45], [0.3, 0, 0.45], [0.9, 0, 0.45], [-2.7, 0.2, 0.8], [2.8, 0.2, 0.75], [2.3, 1.5, 0.35],
    [-4.2, -0.6, 1.1], [4.3, -0.6, 1.1], [-5.3, -1.6, 1.0], [5.4, -1.6, 1.0], [-3.2, -1.7, 1.2], [3.3, -1.7, 1.2], [-1.6, -1.7, 1.2], [0, -1.7, 1.2], [1.6, -1.7, 1.2],
    [-4.4, -3.0, 1.3], [-2.2, -3.2, 1.4], [0, -3.2, 1.4], [2.2, -3.2, 1.4], [4.4, -3.0, 1.3]],
  tidepool: [[-0.4, 0, 0.7], [0.55, 0.3, 0.55], [-0.9, -0.5, 0.55], [0.3, -0.5, 0.45], [1.1, 0.2, 0.4], [-0.2, 0.7, 0.38]],
  mushroom: Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4) * 0.95, Math.sin(i * Math.PI / 4) * 0.95, 0.38]),
  tree: [[0, 0, 0.85]],
  nest: [[0, 0, 0.6]],
};

/** The prop colliders of every secret spot in world coordinates: [{ x, z, r }]. Fed to the walk grid by world.js. */
export const SECRET_SOLIDS = secretSpots.filter(spot => secretArea(SECRET_BY_ID.get(spot.id)) === "land").flatMap(spot => {
  const type = SECRET_BY_ID.get(spot.id).type, cos = Math.cos(SECRET_YAW), sin = Math.sin(SECRET_YAW);
  return (SECRET_COLLIDERS[type] ?? []).map(([lx, lz, r]) => ({ x: spot.x + lx * cos + lz * sin, z: spot.z - lx * sin + lz * cos, r }));
});

/** Secret spots within `radius` of a point, closest first, each with its status (found ones left out). */
export function secretsNear(state, x, z, radius = SECRET_RADIUS) {
  const area = state?.player?.area ?? "land";
  return secretSpots
    .filter(spot => secretArea(SECRET_BY_ID.get(spot.id)) === area)
    .map(spot => ({ spot, secret: SECRET_BY_ID.get(spot.id) }))
    .map(({ spot, secret }) => ({ spot, secret, at: secretPoint(secret, spot) }))
    .map(({ spot, secret, at }) => ({ spot, secret, at, d: Math.hypot(at.x - x, at.z - z) }))
    .filter(({ d, secret }) => d <= radius && !hasId(state?.secretsFound, secret.id))
    .sort((a, b) => a.d - b.d)
    .map(({ spot, secret, at, d }) => ({ secret, spot, at, distance: d, status: secretStatus(secret, state) }));
}

/** The interaction (same shape as world.js interactions) for the secret under the player's feet, or null. */
export function secretInteraction(state) {
  const p = state?.player;
  if (!p || (p.area !== "land" && p.area !== "mine")) return null;
  const hit = secretsNear(state, p.x, p.z)[0];
  if (!hit) return null;
  return {
    id: hit.secret.id, type: "secret", area: p.area, x: hit.at.x, z: hit.at.z, r: SECRET_RADIUS,
    status: hit.status, label: hit.status === "blocked" ? "Disturbed ground" : SECRET_LABELS[hit.secret.type] ?? "Search here",
  };
}

/** Open a secret: coins are paid, a letter joins the collection, and it is recorded as found. Returns the reward or null. */
export function claimSecret(state, id) {
  const secret = SECRET_BY_ID.get(id);
  if (!secret || secretStatus(secret, state) !== "open") return null;
  state.secretsFound.push(secret.id);
  const { coins = 0, cosmetic = null, letterId = null, text } = secret.reward;
  state.coins += coins;
  const newLetter = !!letterId && !state.letters.includes(letterId);
  if (newLetter) state.letters.push(letterId);
  return { secret, coins, cosmetic, letter: letterId ? LETTER_BY_ID.get(letterId) : null, newLetter, text };
}

/** House keepsakes earned from secrets, in SECRETS order: [{ id, name }]. */
export const keepsakes = state => SECRETS.filter(s => s.reward.cosmetic && hasId(state?.secretsFound, s.id)).map(s => s.reward.cosmetic);

export const LETTER_BY_ID = new Map(LETTERS.map(letter => [letter.id, letter]));

/** Save loaders: known ids only, no duplicates, in content order. */
export const sanitizeLetters = raw => (Array.isArray(raw) ? LETTERS.filter(l => raw.includes(l.id)).map(l => l.id) : []);
export const sanitizeSecrets = raw => (Array.isArray(raw) ? SECRETS.filter(s => raw.includes(s.id)).map(s => s.id) : []);

/** One roll after a landed catch: a letter of this water the player has not found yet, or null. */
export function rollLetter(rng, location, state, stats) {
  if (rng.next() >= letterRollChance(location, stats)) return null;
  return pickLetter(rng, location, state.letters);
}
