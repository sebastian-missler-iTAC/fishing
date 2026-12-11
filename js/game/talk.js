// Villager and keeper conversations: small talk that varies, and clue hints that arrive over several days.
// Pure rules and data (no DOM). state.villagerTalk = { [speakerId]: { days, count, given, lastHint, lastLine } }.
//
// A line is "text" (always eligible) or "tag|text" (only while the tag holds; "a&b" needs both). Tags: clear rain fog storm,
// dawn day dusk night, rest (every 7th day), early (first days), settled (many days), green / pro (level), noPermit /
// permits3 / sea, bike / boat / truck, legend (a legend or myth landed), decor (a house milestone claimed), pier / mine
// (finished restoration projects). Lines are picked from (save seed, day, speaker, talks today), so a reload never rerolls,
// and the line said last time is skipped.
import { FISH_BY_ID, GAME_BY_ID } from "./content.js";
import { unknownKeys } from "./clues.js";
import { levelOf } from "./skills.js";
import { timeBucket } from "./time.js";

const REST_EVERY = 7;
const KEEP_DAYS = 8; // talk days remembered per speaker
const KEEP_GIVEN = 16;
const MAX_SPEAKERS = 40;
const SHARED_BELOW = 12; // a speaker with fewer own lines also draws on the shared pools
const PLAIN_TAGS = ["dawn", "day", "dusk", "night"];

// ---------- Shared pools ----------
const SHARED = [
  "Oh, hello there. You always look like you are on your way somewhere good.",
  "Everyone in the village has an opinion about the best fishing spot. Mine changes weekly.",
  "If you smell bread on the wind, follow it. It's never wrong.",
  "I'm told the fish are biting. I'm told that every day, mind you.",
  "There's always something happening in Driftwood Cove, if you stand still long enough.",
  "clear|Not a cloud anywhere. I could get used to this.",
  "rain|Wet day, but the whole village looks freshly washed.",
  "fog|Fog turns the lane into a secret. Everybody tiptoes.",
  "storm|Mind yourself out there. The wind is in a mood today.",
  "dawn|Early bird, are we? The lane is quiet at this hour.",
  "day|Sun's high and everything is exactly where it belongs.",
  "dusk|The lamps are about to come on. My favourite minute of the day.",
  "night|Quiet at this hour. The stars are doing all the talking.",
  "rest|It's the day of rest. I'm resting with my eyes open.",
  "early|You're new around here, aren't you? Welcome to Driftwood Cove.",
  "settled|You've been about for a good while now. The village has started saving you a seat.",
  "green|Just starting out? Everyone fishes badly at first. Even Grandpa Abe, he says.",
  "pro|Folks talk about how well you fish. I pretend I knew you before.",
  "noPermit|If you want to fish past the pond, Agnes at the Permit Office has the stamps.",
  "permits3|Agnes must be wearing out her stamp on you. Good for you.",
  "bike|Is that your bike? Ring the bell when you pass, I like to know.",
  "boat|I saw your sail out past the pier. It looked grand.",
  "truck|A truck of your own! The lane has never been so loud, or so impressive.",
  "legend|They say you landed something legendary. I'd love to hear about it. Slowly.",
  "decor|I hear your house is filling up with trophies. That must be a lot of dusting.",
  "pier|The new pier on the Forest Lake is lovely. I walked it twice to be sure it was real.",
  "mine|They opened the old mine, I hear. I'll stay out here, where the light is.",
];
const SHARED_KID = [
  "Do you know any good jokes? I only know the one about the fish.",
  "I'm not allowed to say what I'm doing. It's a secret. It's a good one.",
  "I'm collecting nice sticks. This one is a sword. Sometimes a rod.",
  "I can hop over the whole crack in the path. Almost.",
  "clear|It's so sunny my shadow has a shadow.",
  "rain|Rain means puddles. Puddles mean everything.",
  "fog|The fog makes everything look like a ghost story. I like it.",
  "storm|I'm supposed to stay in during storms. I'm just standing near the door. That counts.",
  "dawn|I woke up before the roosters!",
  "dusk|I have to go home when the lamps come on. Five more minutes.",
  "night|I'm not supposed to be up. Shh.",
  "rest|Today's a lazy day. Everyone is moving slowly except me.",
  "early|Are you new? I can show you where all the good puddles are!",
  "green|You're just starting? I can help. I know all the good spots by the water.",
  "pro|Everybody says you're the best angler! Can you teach me?",
  "bike|Can I ring your bike bell? Just once?",
  "boat|Is it true you have a real boat? With a sail?",
  "truck|A TRUCK! Can I sit in the back? Please?",
  "legend|You caught a legend? Did it say anything?",
  "decor|Is it true you've got a real fish on your wall?",
];

// ---------- Own pools (added to the time and weather lines each villager already had in life.js) ----------
export const SMALL_TALK = {
  baker: [
    "Rye on Mondays, sweet buns on market days, and whatever's left on everything else.",
    "I count loaves by the weight of the tray. Don't tell anyone, it feels like cheating.",
    "Otto's flour is the finest in the valley. I'd never say it to his face.",
    "The secret ingredient is patience. And also butter. Mostly butter.",
    "Try the seeded loaf. It looks plain and then it isn't.",
    "dawn|My glasses fog up the minute the oven door opens. I've learned to bake by smell.",
    "dusk|The last tray is always for the walk home. Don't tell the customers.",
    "rain|On rainy days everyone buys two buns, one for now and one for the window seat.",
    "storm|A storm makes the dough rise slower. Even yeast prefers to stay inside.",
    "clear|Bakery window open, trays out. This is what I bake for.",
    "rest|Day of rest, so the oven only gets lit for one small batch. For myself, naturally.",
    "settled|You've eaten enough of my bread to count as a regular. A regular gets the heel.",
    "boat|Sea air makes everything taste better. Take a loaf along on the boat.",
    "decor|A house full of trophies? I'd put a bread basket in the middle. For balance.",
    "legend|A legendary fish? I'd bake a loaf in its shape. Yes, I'm serious.",
  ],
  innkeeper: [
    "Rooms are made, stew is simmering, stools are wiped. The inn is ready for anyone.",
    "Nobody leaves my inn hungry. It's not a rule, it's just a fact.",
    "A good pot of tea fixes most things. The rest needs soup.",
    "Sailors tell the best stories, but you should hear what the farmers say after one mug.",
    "I keep a spare quilt behind the counter, in case someone looks cold.",
    "dawn|The porridge goes on before the sun comes up. It's all about the stirring.",
    "dusk|This is when the stools fill up. Pull one over if you like.",
    "night|The fire is low and the lamps are warm. A good hour for stories.",
    "rain|Rain on the roof is the best sound in the inn. Don't let anyone talk over it.",
    "fog|On foggy days travellers drift in without knowing how they found the door.",
    "storm|The shutters rattle but the walls hold. They've held for a hundred years.",
    "rest|Day of rest means a long breakfast, and a long breakfast means a loud inn.",
    "early|New here? There's a room with a view of the harbour if you ever want a night.",
    "green|Fresh from your first catch? Sit down, I'll find something to celebrate with.",
    "pro|The whole inn knows your name. Tonight's stew is named after you. Unofficially.",
    "truck|Parking is tight for a truck. Take the yard behind the stable, I'll keep an eye on it.",
    "legend|Whoever caught that legend gets a second bowl. House rule, as of just now.",
    "decor|I heard about your trophy shelf. A lamp goes well above a shelf, you know.",
  ],
  miller: [
    "Wind from the west means flour by noon. Wind from the east means tea.",
    "A good mill never hurries. It just keeps going until the grain gives in.",
    "I can hear a loose board in the sails from the village. It's a curse and a gift.",
    "Pip says my flour is too fine. Pip says that every week, and every week buys more.",
    "A pinch of millstone dust in the pocket brings luck. Mostly it brings sneezing.",
    "dawn|Sails are slow before breakfast. I'm the same.",
    "day|The mill is turning, the sacks are filling, and nobody needs me for an hour. Lovely.",
    "dusk|The sails wind down with the light. I like to sit and watch them stop.",
    "rain|Wet grain is a worry, wet sails are a nuisance. I'll be indoors, watching both.",
    "clear|A steady breeze and an empty sky. Even the millstone hums.",
    "fog|In fog the sails look like a ghost waving. The children love it.",
    "rest|Day of rest. The sails still turn, but I don't have to pay attention.",
    "early|You must be the new angler. Come by the mill when the wind is up, it's quite a sight.",
    "bike|A bike up the mill road is good exercise. I'd offer you flour for the ride.",
    "settled|The village has gotten used to you, and the mill has gotten used to the village. All settled.",
    "decor|Good houses collect good things. Mine collects flour dust.",
  ],
  oldAbe: [
    "Did I tell you about the carp that stole my hat? Only the one time, I promise.",
    "The pond used to be twice the size. Or I used to be half the size. One of those.",
    "Fishing is ninety percent waiting and ten percent telling people about the waiting.",
    "A good rod, a bad hat and a patient mind. That's all you need.",
    "My granddad taught me to fish. He caught nothing for forty years and loved every minute.",
    "dawn|Early light on the water. The fish haven't read the news yet, so they're easy.",
    "day|Noon bites are the polite ones. They come, they nibble, they leave a note.",
    "dusk|Dusk is when the pond holds its breath. Sit very still.",
    "night|Night fishing is for the brave or the sleepless. I'm both.",
    "clear|Clear day, clear water. A fish can see everything. Be sneaky.",
    "rain|Rain stirs things up. I like it. The fish don't mind either.",
    "storm|Storm! Even I don't fish in a storm. Well, only once. Don't ask.",
    "rest|Day of rest, but the pond doesn't know that. Neither do I.",
    "early|New to the pond, eh? Sit by me and keep your line low.",
    "green|First catches are the best, because they surprise everybody, you most of all.",
    "pro|You've gotten good. I'm only a little jealous. Don't tell Toby.",
    "boat|A boat! I fished from one once. Fell in. Best fishing day of my life, I got a free bath.",
    "legend|A legendary catch! In my day, that was a story with no proof. You have proof!",
    "decor|A house full of trophies. Don't hang the big one over the bed, it'll keep you up.",
    "settled|Every day you come, the pond gets a little prouder. Keep it up.",
  ],
  juniper: [
    "Marigolds for the bees, lavender for the neighbours, and every pot has a secret watering schedule.",
    "Flowers are just patience in a pretty hat.",
    "I talk to the plants. They don't talk back, but they lean toward me. It counts.",
    "The plaza gets the sun first. That's why I planted it first.",
    "If a petal falls on your head, it's a good sign. Probably.",
    "dawn|Dew on the leaves. It's the best time, and no one is around to tell me I'm up too early.",
    "day|The bees are out in force. We're all working hard.",
    "dusk|The flowers close up one by one. You can almost hear them yawn.",
    "clear|A day like this, the whole bed leans toward the sun.",
    "rain|Rain does half my work for me. I'll do the other half under an umbrella.",
    "fog|Fog on the petals looks like tiny pearls. I could stare for an hour.",
    "storm|I tied up the tall ones. The wind can have the rest.",
    "rest|Day of rest, but weeds don't rest. I do a little weeding, for the soul.",
    "early|Welcome! Take a flower from the edge of the bed, but only a small one.",
    "settled|You've walked past my beds so many times I should plant one for you.",
    "bike|Mind the flowerbeds with the bike, dear. The wheels are heavy, the petals are not.",
    "decor|A house full of keepsakes is lovely. Add a window box and it's perfect.",
  ],
  toby: [
    "I counted the puddles on the way here. Nineteen. Nobody believes me.",
    "I found a feather! It's either a heron or a very large sparrow.",
    "Grandpa Abe says I'm the best frog spotter in the village. I'm the only one.",
    "I named all the frogs. The big one is Admiral Plop.",
    "A real fish just looked at me! It winked. I think.",
    "dawn|The best frogs are awake before breakfast. I checked.",
    "day|The dragonflies are zooming. I'm trying to zoom with them.",
    "dusk|The frogs are singing! It's the loudest song in the whole world.",
    "rain|It's raining frogs! No, wait, it's raining rain. But frogs come out too.",
    "clear|Perfect day for pond-watching. I brought a jar. For looking, not for keeping.",
    "fog|I can't see the pond but I can hear it. The pond is bubbling!",
    "storm|Grandpa says no ponds in a storm. I'm looking at it through the window.",
    "legend|You caught a legend?! Grandpa Abe will faint. Please tell him slowly.",
    "boat|A real boat! I'd paddle in a bathtub if I had one. Do you have a bathtub?",
  ],
  elsie: [
    "I paint the sea every morning. It never sits still, and neither do I.",
    "Blue is the hardest colour. It's the only one that keeps changing its mind.",
    "I keep a tiny jar of sea water for mixing. Don't tell the tide.",
    "Gulls have strong opinions about my easel. It's usually where they want to stand.",
    "A painting is done when the light changes and you aren't sorry.",
    "dawn|At first light the sea is the colour of apricots. It lasts about five minutes.",
    "day|The sea is bright and busy, and I can't pick a single colour. I'll use them all.",
    "dusk|Soon the whole sky will be pink and gold. I'm saving my best brush for it.",
    "night|The sea at night is only blue-black, with silver where the stars land. Simple. Hard.",
    "clear|Good light, honest colours. The painting practically paints itself.",
    "rain|Rain blurs the horizon into watercolour. I couldn't ask for a better teacher.",
    "storm|Storm clouds are all purple and iron. I'd paint them if my hands would stop shaking.",
    "rest|A day of rest means painting only for pleasure. Which is every day, but today with permission.",
    "early|A new face on the dune! Stand a little to the left, you're the perfect focus.",
    "boat|I saw your sail on the horizon yesterday. It made the whole painting better.",
    "decor|A house with a gallery wall? Lend me a corner for a small seascape.",
    "mine|Dark places make the best contrast. I may sketch the mine entrance one day.",
  ],
  rowan: [
    "I've listed forty-one birds so far. Forty-two if you count the one Toby swears he saw.",
    "A heron is just a statue that decides to move. Eventually.",
    "Binoculars are great, but a still, patient mind sees more.",
    "I keep a notebook of every song. It's mostly question marks.",
    "Silence in the woods isn't silence. It's a hundred small things waiting.",
    "dawn|The dawn chorus is the best concert in the world, and the ticket is free.",
    "day|Midday is quiet for birds. They're all napping. I envy them.",
    "dusk|Listen. That's the evening thrush. The same tune every day, and every day I forget how lovely it is.",
    "night|An owl, I think. Somewhere behind the trees. I'd tell you where, but it moves.",
    "clear|Clear skies mean sharp calls. Today the woods are crystal.",
    "rain|Rain keeps most birds quiet. The wren sings anyway. I respect that.",
    "storm|Storm birds are low and quick. I'll stay under the trees and take notes.",
    "rest|A day of rest for the birds too. I'll watch them rest. It's very restful.",
    "early|First time on the forest trail? Walk softly, it's all one big stage.",
    "pier|The new pier gives a wonderful view of the water birds. I've been there three times already.",
    "mine|Bats, I hear, live in the old mine. I've asked politely to join them. No reply yet.",
    "decor|A trophy room? I'd add a feather or two. Fallen ones only, of course.",
  ],
  gus: [
    "Forty years of knots and I still tie the wrong one on Mondays.",
    "A net is just a lot of small decisions tied together. Like a village.",
    "The sea keeps its own time. I just try to arrive when it's ready.",
    "My eyes aren't what they were, but my ears can hear a gull sneeze.",
    "Rope remembers every knot. You can't lie to it.",
    "dawn|Early tide, early gulls, early me. We're all grumpy and it's all right.",
    "day|The sun's high and the nets dry fast. Good mending weather.",
    "dusk|Boats come in at dusk. I wave at every one, even the ones I don't know.",
    "night|The pier at night is just you, the water and the creak of old wood. Perfect.",
    "clear|A clear horizon, a long line and a warm plank. What more does a man need?",
    "rain|Rain makes the ropes stiff and my knees complain. But the sea sounds lovely.",
    "fog|In fog the pier disappears. I just keep mending and trust it's still there.",
    "rest|Day of rest means the nets can wait. The tea can't.",
    "early|New to the pier? Mind the loose plank by the third post.",
    "boat|You've got your own boat now, haven't you? Then you know why I never left.",
    "sea|The Sea Shore permit! Now you can sit with me properly. Bring a stool.",
    "legend|A legend caught. I remember when I almost caught one. I'll tell you tomorrow.",
    "decor|A house with a trophy shelf, they say. Mine has a hook for hats and a hook for more hats.",
  ],
  hazel: [
    "I walk the whole lake trail twice a day. Every day it's a different trail.",
    "The forest has a memory. It remembers every footprint, every berry, every fallen log.",
    "A ranger's job is mostly looking at things and writing 'nothing wrong'. Best job there is.",
    "If you meet a deer, don't stare. Look at its ears. It likes that better.",
    "Moss grows on the north side of a tree. Unless the tree has other ideas.",
    "dawn|Mist on the trail, deer at the edge, coffee in the flask. A perfect start.",
    "day|The woods are busy at midday. Insects, squirrels, hikers. Everyone has somewhere to be.",
    "dusk|Best light of the day for tracks. Every footprint turns gold.",
    "night|Don't walk the trail without a light. Even I don't, and I know every root.",
    "clear|A clear day on the trail. You can see all the way to the highlands.",
    "fog|Fog on the trail is a gentle sort. Walk slowly and it forgives you.",
    "storm|A storm in the woods means fallen branches by morning. I'll be out clearing them.",
    "rest|Even rangers rest. I rest by walking slower.",
    "early|New to the trails? Stay on the path and you'll see more than if you wandered.",
    "green|Don't worry about the big woods. Everyone starts with a short walk.",
    "pier|The new pier is a lovely addition. I check its planks every week, out of love, not worry.",
    "mine|The mine opening is a big event. I made sure there were signs. Please read them.",
    "legend|You caught a legend? The forest hums when that happens. I'm not kidding.",
    "decor|A house full of trophies is nice. A house full of mud boots is better.",
  ],
  maribel: [
    "A hive hums in B flat. I checked with the church organ once.",
    "Don't wave your arms around bees. Walk like you've got somewhere pleasant to be.",
    "Every jar of honey tastes of one week of flowers. Imagine that.",
    "I haven't been stung in two years. Don't ask about the year before.",
    "A queen bee never leaves home. I respect her for it.",
    "dawn|The bees wake slowly. Everyone's allowed their morning.",
    "day|The hives are busy. The clover's up, and everyone has a job to do.",
    "dusk|They come home in lines, legs full of gold. I could watch it all evening.",
    "clear|Perfect day for foraging. The whole meadow hums.",
    "rain|Bees stay indoors in the rain. I stay out with a tarp. We each have our place.",
    "fog|In fog they stay home. I check the lids and drink tea.",
    "storm|The hives are tied down and the bees are tucked in. Now we wait.",
    "rest|A day of rest, but bees don't know that. I hum along.",
    "early|New here? Come to the hives later, I'll show you how to look without disturbing.",
    "settled|The bees have started recognising you. Or at least they've stopped minding.",
    "decor|A house full of keepsakes? Put a honey jar on the shelf. Mine is the golden one.",
  ],
  lark: [
    "Forty-three letters today, and none for me. That's the job.",
    "I know every gate by the sound of its latch. Don't tell the gate.",
    "The best letters are the ones that smell like the sea. You know it when you get one.",
    "I deliver good news, bad news and bills. The bills hurt my feelings.",
    "A bun at the bakery, a chat at the inn, a letter at the door. That's the route.",
    "dawn|Early post! The sack is full, the lane is quiet, and the buns are warm.",
    "day|On my rounds. If you're expecting something, it's probably just late.",
    "dusk|Last delivery of the day. I'll walk the lane slowly, for the view.",
    "clear|Dry roads, light sack, good boots. A postman's dream.",
    "storm|The letters are dry, the postman is not. Please send tea.",
    "fog|In fog I deliver by memory. It works, mostly.",
    "rest|Day of rest means no post. I deliver gossip anyway.",
    "early|New in town? Your first letter will come. I'll make sure it knocks twice.",
    "bike|Nice bike! If I had one, I'd save an hour a day. And my knees.",
    "settled|I'm learning your footsteps. I know it's you before you turn around.",
    "legend|A legendary catch? That should be in a letter. I'll make sure Nell hears.",
    "decor|A house with a gallery? I'll deliver any parcels for it with extra care.",
  ],
  silas: [
    "Every piece of wood has a shape waiting inside. I just remove the extras.",
    "A sharp knife is a quiet knife. The only noisy one is a dull one.",
    "Cedar smells like a good memory. Pine smells like a good morning.",
    "I carve a little trout every season. Each one a bit better, none quite right.",
    "Don't rush the grain. It always knows more than you do.",
    "dawn|Morning light is best for carving. You can see every curl.",
    "day|Shavings on my boots, tea at hand. A good midday.",
    "dusk|Putting the tools away is half the craft. Each in its own place.",
    "night|A lamp, a knife, a quiet room. That's all I need.",
    "clear|Dry wood and a bright day. The knife practically carves itself.",
    "storm|Wood swells in a storm. I'll let it rest and sharpen my patience.",
    "fog|Fog slows everything, which suits a carver. I'll finish this curl.",
    "rest|Day of rest, so just a little whittling. For the soul.",
    "early|New in the village? I'll carve you a small fish if you stand still long enough.",
    "decor|A shelf of keepsakes is like a grain of wood: each ring tells a year.",
    "legend|A legendary fish, you say? I'd love to carve one. I'd need a good look, though.",
    "mine|The mine timbers are old oak. I'd love to see them. I'd cry a little.",
  ],
  kit: [
    "My kite is called Gust. It does what it wants.",
    "I can get it up to the top of the sky. Getting it down is the problem.",
    "Fern says I'm too loud. Fern is louder.",
    "dawn|I'm up first! The wind is best before anyone else wakes.",
    "clear|It's PERFECT kite weather!",
    "storm|I'm not flying in this. My kite would end up in the sea.",
  ],
  fern: [
    "I'm practicing my catch! I've dropped it eleven times. That's practice.",
    "Kit says I throw like a fish. I don't know what that means, but it sounds like a compliment.",
    "I can catch it behind my back now! Almost.",
    "dawn|Early practice is the best practice.",
    "rain|My ball's gone all squishy. Still catches, though.",
    "clear|Great day for catch. Want to play?",
  ],
  iva: [
    "I hike this trail every week. The lake looks different every time.",
    "dawn|Early light on the lake is worth every blister.",
    "rain|A little rain never hurt a hiker. A lot of rain hurts a bit.",
    "fog|Foggy hikes are quiet ones. I like those.",
    "green|The trail is easy, I promise. It's the second hill that fibs.",
    "pier|The new pier is wonderful. A lakeside walk without the mud.",
  ],
  oren: [
    "The mountain doesn't care how fast you climb. That's why I like it.",
    "Each switchback has a different bird. I'm counting them.",
    "clear|Perfect day for the high trail. You can see the sea from the top.",
    "fog|Fog on the mountain, quiet boots. A good hike.",
    "storm|I'll wait out the storm at the hut. Ingrid has the soup.",
    "dusk|The slopes turn amber at this hour. Worth the climb back down in the dark.",
  ],
  edda: [
    "This little gap is mine. Don't tell the others.",
    "A quiet hour with a rod is better than a loud hour with a crowd.",
    "dawn|Early light, quiet bank, line in the water. That's all I want.",
    "rain|A little rain doesn't scare the fish. It scares my sandwiches.",
    "pro|You fish better than I do, and I've been here for ten years. I'm delighted, not jealous.",
    "green|Just starting? Cast gently. The fish are shy.",
  ],
  perry: [
    "I walked all the way up here for these fish. They'd better be worth it.",
    "Fishing is mostly sitting and mostly good. Mostly.",
    "dusk|This is the hour. Everyone knows it. Even the fish.",
    "clear|A good day. Not a great day, but good. I'll take it.",
    "rain|I brought a hat. The hat's lost. The rain hasn't.",
    "green|Don't worry about the big ones yet. A small fish is still a fish.",
  ],
  ash: [
    "Fallen branches are good for the soil, but bad for boots. I move the second kind.",
    "Every tree I trim has a story. I just don't know it.",
    "dawn|Dew on the leaves. The forest smells new.",
    "storm|After a storm I've got work for a week. I like it.",
    "pier|The new pier is a good bit of timber work. Solid.",
    "mine|Opening the mine means new timber to check. I'm thrilled and tired already.",
  ],
  tess: [
    "I take the bends slowly. Every bend has a little life in it.",
    "A bike is the best thing since bread. Rather like bread, actually.",
    "dawn|Early rides are the best. The lane is empty and the air is sharp.",
    "rain|Wet roads mean slow rides. I enjoy those more than I admit.",
    "bike|Another biker! We should have a secret wave. Two fingers.",
    "clear|Perfect cycling weather. Even the hills look flatter.",
  ],
  // Keepers (keyed by shop id).
  store: [
    "Fish on the counter, coins in your pocket. That's the happiest way to start.",
    "I keep the freshest prices in the valley. And the nicest scale, if I say so myself.",
    "A good bag is half the angler. The other half is luck.",
    "I weigh every fish honestly. Even the ones that don't look like they'd want me to.",
    "I've sold so many fish, I'm starting to recognise them.",
    "dawn|Open early! The best catches come in with the dew.",
    "day|Busy day at the shop. Take your time, nobody is rushing you.",
    "dusk|Last customers of the day, please. I've got tea waiting.",
    "rain|Rainy days bring people in. And puddles. I keep a mop by the door.",
    "storm|The shutters are down, the lamp is lit. Only the brave are at the counter.",
    "early|You're new, aren't you? Welcome. Sell what you've caught and see how it feels.",
    "green|Every angler starts with a small bag. A small bag is a good start.",
    "pro|You're one of my best customers now. I'd give you a discount, but then I'd have no shop.",
    "truck|The truck cooler is a lovely thing. Park nearby and I'll weigh everything on the spot.",
    "decor|A house full of trophies? I'd love to see it. I'll leave the scale at home.",
    "legend|A legendary fish! Please don't sell that one. Keep it for the wall.",
  ],
  tackle: [
    "A good line is like a good friend: strong, patient, and invisible until needed.",
    "Rods are like pencils. The best one is the one that suits your hand.",
    "I could talk about reels all day. Don't ask me to stop.",
    "I tested every hook in the shop. I only got caught twice.",
    "Bait matters. Not the smell, I mean, the choice. Although the smell too.",
    "dawn|First customers, first coffee, first bait of the day. Lovely.",
    "day|Keep your tackle dry and your knots tight. That's most of it.",
    "dusk|Dusk is the hour for lines and stories. Mostly stories.",
    "rain|Rainy day, drippy rods. Please wipe your boots.",
    "storm|A storm is a good day to check your gear. Not to use it.",
    "clear|Fine day for a new reel. I'm saying it for the shop.",
    "early|Just starting? The basic rod is a good one. It forgives mistakes.",
    "green|A worm is a fine bait. Don't let anyone tell you otherwise.",
    "pro|You've got the best tackle in the valley. Almost. I kept one reel back.",
    "boat|A boat needs a heavier line. I'll show you one that sings in the wind.",
    "legend|A legendary catch! Was it the line or the luck? Let's say both.",
  ],
  lodgeKiosk: [
    "Pine smoke, hot tea and a wide window over the lake. That's the lodge.",
    "People come for the lake, stay for the quiet, and leave with pinecones in their pockets.",
    "The kettle hasn't been cold since the lodge opened.",
    "Every guest leaves a story on the wall. Mine are mostly about weather.",
    "dawn|Mist on the water and tea in the cup. The best way to start.",
    "day|Quiet at the lodge. The lake is shimmering, the kettle is humming.",
    "dusk|The lamp is lit, the stove is warm. Stay a while.",
    "night|The woods are loud at night, but only in a gentle way.",
    "rain|Rain on the lodge roof is the best soundtrack. I never get tired of it.",
    "fog|Fog on the lake and the lodge smoke blending. Every day a painting.",
    "storm|The old pines creak but they hold. So does the lodge.",
    "early|New to the lake? Take the lodge path. It's flat and full of birds.",
    "green|Start with the lakeside spots. The fish are patient with beginners.",
    "pier|The new pier is wonderful. Walk it at sunrise.",
    "legend|A legendary catch from the lake? We'll put your name on the wall.",
  ],
  campKiosk: [
    "The river's loud and the fire's warm. Everything else is a detail.",
    "Boots by the fire, line in the water, soup in the pot. That's the camp.",
    "I've been at the river camp for years. The river has never repeated a single song.",
    "People think a campfire is for warmth. It's for conversation.",
    "dawn|Early light on the rapids. Coffee's ready.",
    "day|The river is busy, the camp is lazy. A good balance.",
    "dusk|Dusk by the fire. Come sit. No one's in a hurry.",
    "night|The river sounds different at night. Deeper, somehow.",
    "rain|Rain on the tents, rain on the river. I like it. Mostly I like the soup.",
    "storm|The river rises in a storm. We keep a respectful distance.",
    "fog|Fog on the water at the camp. Everything's soft and slow.",
    "early|First time at the river? Mind the slippery rocks.",
    "green|The calm eddy is a gentle place to learn. The bend is for later.",
    "pro|You handle the bend like you were born at the camp. Respect.",
    "truck|A truck by the camp! Park it by the fire, I'll keep it warm.",
    "legend|A legend from the river? The camp cheers. Quietly, because of the fish.",
  ],
  hutKiosk: [
    "Up here the air is thin, the soup is thick, and the view is free.",
    "Every hiker who reaches the hut gets a cup of something hot. House rule.",
    "I've watched the weather roll in from the hut for years. It always rolls in politely.",
    "The stove never goes cold. It also never goes quiet.",
    "dawn|Sunrise from the hut is a different colour every day. Today's is pink.",
    "day|Clear air and a long view. Take a deep breath, it's free.",
    "dusk|Evening light on the slopes. Worth the climb alone.",
    "night|The stars are close up here. You could almost touch them.",
    "rain|Rain on the hut roof, soup on the stove. The best hour.",
    "fog|When the fog rolls in, the hut disappears. So do I, into the blankets.",
    "storm|The hut is solid. The wind howls, the stove glows, I drink tea.",
    "early|You made it up the mountain! Warm your hands by the stove.",
    "green|Take the lake path slowly. The altitude is a trickster.",
    "pro|You've climbed this far, you're one of us now. Sit by the stove.",
    "legend|A legend from the mountain lake? I'll tell every hiker today.",
  ],
  beachKiosk: [
    "Salt in the air, sand in my boots and no schedule at all. Life is good.",
    "I sell bait, snacks and sunsets. The sunsets are free.",
    "The sea never says the same thing twice, but it always sounds like it's about to.",
    "A good beach day is made of three things: shade, snacks, and not being in a hurry.",
    "dawn|The tide's out and the gulls are loud. A fine start.",
    "day|Beach is busy, sun's high, shade is gold. Grab a seat.",
    "dusk|The sun is going down. Everyone goes quiet. Even the gulls.",
    "night|The waves sound bigger at night. They're not. It's just quieter.",
    "clear|Perfect day. I'd say it every day, but today it's true.",
    "rain|Rain on the beach. Nobody's here. I have the whole sea to myself.",
    "fog|Foggy beach. The sea sounds closer and the gulls sound sillier.",
    "storm|The sea is angry today. We admire it from a respectful distance.",
    "early|Welcome to the beach! The sea permit is a short walk away.",
    "boat|Is that your boat out there? It looks wonderful against the horizon.",
    "sea|Sea Shore permit in hand, then. The best fish are out past the waves.",
    "legend|A legendary fish from the sea? I'll tell the gulls. They'll tell everyone.",
  ],
  hunter: [
    "A good hunter is quiet, patient and a little bit lucky. I'm two of the three.",
    "The woods don't owe you a thing. Be polite and they might still be kind.",
    "Take only what you need and leave the rest to the forest. That's the only rule.",
    "Wind tells you everything. Learn to read it.",
    "A good bow hums when it's drawn. Listen for it.",
    "dawn|Best hour of the day. Animals are out, the air is cold and no one's watching.",
    "day|Midday is for mending gear and drinking tea. The woods can wait.",
    "dusk|Dusk is the second best hour. Don't be late.",
    "night|The woods change at night. Walk carefully, and with a light.",
    "clear|Clear day, steady wind. Fine hunting weather, if you're quiet.",
    "rain|Rain muffles your steps, but it hides theirs too. Careful.",
    "fog|In the fog, every shape could be an animal. Most are stumps.",
    "storm|No hunting in a storm. Even the bears stay in.",
    "early|New to the grounds? Walk slowly and look more than you shoot.",
    "green|Start with the small animals. They teach you patience.",
    "pro|You've become a real hunter. I can tell by how quietly you walk.",
    "decor|A trophy wall? Don't hang too many. The best ones are in your memory.",
    "legend|A legendary animal! Few people ever see one. Treat it with respect.",
  ],
};

// ---------- "Come back in a few days" lines for a speaker who is still thinking about a clue ----------
const THINKING = {
  innkeeper: ["There's something a sailor told me, but it's slipped under the stew. Come back in a few days, love.", "I'm still stirring an old story into place. Ask me again after a few days."],
  oldAbe: ["There's more to that tale, but my memory's out fishing. Come back in a few days.", "Let an old man think. A few days, and I might remember."],
  toby: ["I know another secret but I have to think about it. Come back in a few days!", "I'm still thinking. It's a big secret and my head is full of frogs."],
  elsie: ["There's something I saw, but I haven't found the right colour for it. In a few days, perhaps.", "Let me sit with the picture a while. It may come to me in a few days."],
  rowan: ["I want to check my notebook first. Come back in a few days.", "I'm not sure yet. I'd like to see it twice before I say."],
  gus: ["Not today. The sea's thinking about it and so am I. Come back in a few days.", "I've got a yarn for you, but it needs mending. A few days, lad."],
  hazel: ["I have something to tell you but I want to be sure. Find me on the trail in a few days.", "Give me a few days. I'll walk the lake trail and see what I remember."],
  lodgeKiosk: ["I've heard more, but it needs a few days to settle, like the tea.", "Ask me again after a few days. I'm still sorting what the hikers said."],
  campKiosk: ["There's more gossip from the river, but it hasn't come downstream yet. A few days.", "Give me a few days. Some stories need to simmer."],
  hutKiosk: ["I've got something, but the wind's still carrying it. Come back in a few days.", "A few days' thinking and I'll know."],
  beachKiosk: ["Hmm, not yet. The tide hasn't brought it in. Come back in a few days.", "Ask me in a few days. It's on the tip of my tongue, under the salt."],
  hunter: ["I'm still weighing what I know. Come back in a few days.", "There's more, but I don't say half-sure things. Give it a few days."],
};
const THINKING_GENERIC = ["I'm still thinking about it. Come back after a few days, I might remember something.", "Give me a few days to remember properly."];

// A second (third ...) talk on the same day: warm, and never a hint.
const REPEAT = [
  "We've only just talked. Let me catch my breath, then come back later.",
  "Ha, we already had our chat today. Come see me again another day.",
  "I've said my piece for today. Tomorrow I may think of something new.",
  "Back so soon? Nothing new since a minute ago, I'm afraid.",
  "Same as a moment ago, friend. Go on, the day is waiting for you.",
  "Our talk is still warm. Give me a while and I'll have more to say.",
];

// ---------- Rules ----------
/** A stable 32-bit mix of a few values. */
export function mix(...values) {
  let h = 0x9e3779b9;
  for (const v of values) {
    const s = String(v);
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
  }
  return (h ^ (h >>> 13)) >>> 0;
}

const anyLegend = state => state.discovered.some(id => FISH_BY_ID[id]?.legendary || FISH_BY_ID[id]?.mythic)
  || Object.keys(state.huntLog ?? {}).some(id => GAME_BY_ID[id]?.legend && state.huntLog[id]?.count > 0);

/** The tags that currently hold for this save, weather and moment. */
export function talkTags(state, weather) {
  const tags = new Set([weather, timeBucket(state.timeMs)]);
  const level = levelOf(state.xp);
  const permits = state.permits?.length ?? 0;
  const add = (cond, tag) => { if (cond) tags.add(tag); };
  add(state.day % REST_EVERY === REST_EVERY - 1, "rest");
  add(state.day < 4, "early");
  add(state.day >= 20, "settled");
  add(level < 5, "green");
  add(level >= 12, "pro");
  add(permits === 0, "noPermit");
  add(permits >= 3, "permits3");
  add(state.permits?.includes("sea"), "sea");
  add(state.vehicles?.bike, "bike");
  add(state.boatOwned, "boat");
  add(state.vehicles?.truck, "truck");
  add(anyLegend(state), "legend");
  add(state.milestonesClaimed?.length > 0, "decor");
  add(state.projects?.forestPier?.done, "pier");
  add(state.projects?.oldMine?.done, "mine");
  return tags;
}

/** The whole pool of one speaker: [{ text, tags, weight }]. A line's index is its stable number (lastLine). */
export function poolFor(id, roleLines = {}, kid = false) {
  const parse = (raw, weight) => {
    const cut = raw.indexOf("|");
    return { text: cut < 0 ? raw : raw.slice(cut + 1), tags: cut < 0 ? [] : raw.slice(0, cut).split("&"), weight };
  };
  // The old time and weather lines of life.js come first, so they stay in the mix.
  const old = Object.entries(roleLines).map(([tag, text]) => ({ text, tags: [tag], weight: 3 }));
  const ownRaw = SMALL_TALK[id] ?? [];
  const own = ownRaw.map(raw => parse(raw, 3));
  const shared = ownRaw.length >= SHARED_BELOW ? [] : (kid ? SHARED_KID : SHARED).map(raw => parse(raw, 1));
  return [...old, ...own, ...shared];
}

const eligible = (line, tags) => line.tags.every(t => tags.has(t));

/** Pick one line of the pool: weighted, deterministic, and never the line said last time (when there is a choice). Returns its index or -1. */
export function pickLine(state, key, pool, tags, count, lastLine) {
  const ok = pool.map((l, i) => i).filter(i => eligible(pool[i], tags));
  if (!ok.length) return -1;
  const fresh = ok.filter(i => i !== lastLine);
  const list = fresh.length ? fresh : ok;
  // Lines that fit this exact moment (beyond the plain time of day) are favoured over the plain ones.
  const weights = list.map(i => pool[i].weight * (pool[i].tags.some(t => !PLAIN_TAGS.includes(t)) ? 2 : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = mix(state.rngSeed, state.day, key, count) % total;
  for (let i = 0; i < list.length; i++) { r -= weights[i]; if (r < 0) return list[i]; }
  return list[list.length - 1];
}

// Hint pacing (see AGENTS.md): no hints on the first in-game day, never on a first meeting, one per speaker every 2-4 days,
// and at most HINTS_PER_DAY new hints in total across all villagers and keepers.
export const HINTS_PER_DAY = 2;
const FIRST_HINT_DAY = 1; // state.day 0 is the shown "Day 1" (the tour day)
const TRUST_LEVEL = 3; // from this level on a second visit is enough, before it a third distinct day
const MEETINGS_NEEDED = 2;

/** Days to wait between two hints of one speaker: 2 (half of them), 3 or 4, fixed per (save, speaker, hints given so far). */
export const hintGap = (state, key, given) => {
  const r = mix(state.rngSeed, key, "gap", given) % 20;
  return r < 10 ? 2 : r < 17 ? 3 : 4;
};

function entryFor(state, key) {
  const table = state.villagerTalk ??= {};
  return table[key] ??= { days: [], count: 0, given: [], lastHint: -1, lastLine: -1 };
}

const hintsToday = state => Object.values(state.villagerTalk ?? {}).filter(e => e.lastHint === state.day).length;

/** Whether this speaker may hand out a hint right now: the gates only (a clue still has to be left to tell). `e` may be undefined. */
function hintGate(state, key, e) {
  if (state.day < FIRST_HINT_DAY || !e) return false;
  if (e.days.at(-1) === state.day) return false; // already talked today: only the repeat line
  const met = e.days.filter(d => d < state.day).length; // earlier days: this talk must not be the first meeting
  if (met < (levelOf(state.xp) >= TRUST_LEVEL ? MEETINGS_NEEDED - 1 : MEETINGS_NEEDED)) return false;
  if (e.lastHint >= 0 && state.day - e.lastHint < hintGap(state, key, e.given.length)) return false;
  return hintsToday(state) < HINTS_PER_DAY;
}

/**
 * One conversation with a speaker (villager id or shop id). Updates state.villagerTalk and returns
 * { line, clue, text, pending, repeat }: `line` is the whole text to show, `clue` the clue it hands out (or null), `text` the
 * small talk part, `pending` whether a hint is held back for a later day and `repeat` a same-day repeat talk (never a hint).
 * `speaker` = { roleLines, kid, clues: [{ speciesId, facts, text }] } (clues in the order they are given).
 */
export function talkTurn(state, key, weather, speaker) {
  const e = entryFor(state, key);
  if (e.days.at(-1) === state.day) {
    e.count = Math.min(e.count + 1, 999);
    const line = REPEAT[mix(state.rngSeed, state.day, key, e.count, "rep") % REPEAT.length];
    return { line, clue: null, text: line, pending: false, repeat: true };
  }
  const gate = hintGate(state, key, e); // judged before today is entered
  const prior = e.days.length;
  e.days.push(state.day);
  if (e.days.length > KEEP_DAYS) e.days.splice(0, e.days.length - KEEP_DAYS);
  e.count = 0;
  const pool = poolFor(key, speaker.roleLines, speaker.kid);
  const idx = pickLine(state, key, pool, talkTags(state, weather), 0, e.lastLine);
  const small = idx >= 0 ? pool[idx].text : "";
  if (idx >= 0) e.lastLine = idx;

  const next = (speaker.clues ?? []).find(c => unknownKeys(state, c.speciesId, c.facts).length) ?? null;
  if (next && gate) {
    e.lastHint = state.day;
    const tag = `${next.speciesId}:${next.facts.join("+")}`;
    if (!e.given.includes(tag)) e.given.push(tag);
    if (e.given.length > KEEP_GIVEN) e.given.splice(0, e.given.length - KEEP_GIVEN);
    return { line: small ? `${small} ${next.text}` : next.text, clue: next, text: small, pending: false, repeat: false };
  }
  // Not yet: small talk, and (after the first meeting, about every other time) a line that something may come later.
  if (next && prior > 0 && mix(state.rngSeed, state.day, key, "wait") % 2 === 0) {
    const waits = THINKING[key] ?? THINKING_GENERIC;
    return { line: waits[mix(state.rngSeed, state.day, key, "w") % waits.length], clue: null, text: small, pending: true, repeat: false };
  }
  return { line: small, clue: null, text: small, pending: !!next, repeat: false };
}

/** Whether talking to this speaker now would hand out a new hint (a pure peek, nothing is updated). */
export function hintDue(state, key, speaker) {
  const next = (speaker.clues ?? []).find(c => unknownKeys(state, c.speciesId, c.facts).length);
  return !!next && hintGate(state, key, state.villagerTalk?.[key]);
}

/** Defensive loader: known shapes only, small numbers only, nothing from the future. */
export function sanitizeTalk(raw, day) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  const int = (v, lo, hi, fallback) => (Number.isInteger(v) ? Math.min(hi, Math.max(lo, v)) : fallback);
  for (const key of Object.keys(raw).slice(0, MAX_SPEAKERS)) {
    const e = raw[key];
    if (!/^[A-Za-z][A-Za-z0-9]{0,23}$/.test(key) || !e || typeof e !== "object") continue;
    const days = [...new Set((Array.isArray(e.days) ? e.days : []).filter(d => Number.isInteger(d) && d >= 0 && d <= day))].sort((a, b) => a - b).slice(-KEEP_DAYS);
    const given = [...new Set((Array.isArray(e.given) ? e.given : []).filter(g => typeof g === "string" && /^[\w:+]{1,80}$/.test(g)))].slice(-KEEP_GIVEN);
    out[key] = {
      days, given,
      count: int(e.count, 0, 999, 0),
      lastHint: int(e.lastHint, -1, day, -1),
      lastLine: int(e.lastLine, -1, 999, -1),
    };
  }
  return out;
}
