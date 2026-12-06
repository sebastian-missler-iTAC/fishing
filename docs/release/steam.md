# Driftwood Cove Steamworks worksheet

## Steam Direct and the app credit

1. Sign in at [Steamworks](https://partner.steamgames.com/) with the account authorized to publish Driftwood Cove. For a first app, follow Steamworks onboarding. The legal publisher reviews and signs the agreements and completes identity, tax and payout verification in Steamworks. The payout account holder must match the legal publisher name entered there. Keep ID documents, tax answers and bank details in the official onboarding flow. [Steamworks onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)
2. Pay the app fee in the onboarding flow, or use the app-credit button on the Steamworks home page if the partner account is already set up. Valve lists **US$100 or local equivalent per app**, with any applicable VAT shown at checkout. Steam Wallet funds are ineligible. Only a partner admin can purchase an additional credit for an established partner, and only the Steam account that paid can activate its credit. The invoice is issued to the paying individual account. The fee is non-refundable and is recouped through a payout after the app reaches **US$1,000 in Steam Adjusted Gross Revenue**. [Steam Direct fee](https://partner.steamgames.com/doc/gettingstarted/appfee)
3. Use the credit to create **Driftwood Cove** as a game. Record its AppID and Windows depot ID once Valve assigns them. Confirm the publisher display name, launch pricing, release territories and date with the publisher.
4. For a first release, allow at least **21 days after payment** and at least **14 days with the Coming Soon page publicly visible**. The store page and build must also pass Valve review. Valve recommends submitting the store page at least seven business days before you want it public. [Onboarding timeline](https://partner.steamgames.com/doc/gettingstarted/onboarding) · [Coming Soon](https://partner.steamgames.com/doc/store/coming_soon) · [Review process](https://partner.steamgames.com/doc/store/review_process)

## Store description

### Short description

Cast in quiet ponds, rushing rivers, and the open sea in a cozy single-player fishing game. Follow village rumours, upgrade your gear, and fill your home collection with rare catches as weather and daylight change.

### About This Game

Start with a rod at the village pond and earn your way to forest lakes, mountain rivers, and the open sea. Choose where to cast, watch for the bite, and balance your reel against the pull of each catch. Sell fish to fund better gear, new bait, and permits for harder waters.

- **Fish through changing conditions.** Dawn, dusk, rain, fog, and storms change what you can catch. Read the notice board and follow clues to find elusive fish and legendary creatures.
- **Make Driftwood Village your home.** Meet the villagers, take on daily orders, and display your best catches in the collection showroom. Watch for messages in bottles and follow them to hidden spots.
- **Explore on land and at sea.** Unlock a bicycle, truck, and boat as you progress. Hunt wildlife with bows or a rifle in permitted areas, then restore a trawler and head out to the storm-swept Deep Trench.

Proposed Steam tags for the publisher to review: Fishing, Cozy, Relaxing, Exploration, Singleplayer, Simulation, and Hunting. Confirm the store-language fields against the playable build and use only measured minimum system requirements. [Steam store description guidance](https://partner.steamgames.com/doc/store/page/description) · [Game guide](../../README.md)

## Content Survey

### Generative AI disclosure

> Driftwood Cove uses pre-generated artwork and music created with Google Gemini, including the in-game soundtrack. The game does not generate AI content during play.

Mark **Pre-Generated**. Before submitting, check that this statement covers all shipped AI-assisted content, including any store art, narrative, localization or audio added after this draft. Retain the source exports, generation history and applicable Gemini terms with the release records. [Steam Content Survey](https://partner.steamgames.com/doc/gettingstarted/contentsurvey)

### Content to disclose and demonstrate

| What the player can encounter | Where Valve can see it |
| --- | --- |
| Fishing, including hooking and reeling fish in a stylized catch sequence | Start a new game and cast at the Village Pond. Wren's tour points to the pond. |
| Hunting wildlife with arrows and rifle shots, including wounded or dead animals. The player can pick up downed game as fur or feather bundles. | Earn the Forest Lake permit, visit Hugo's Hunter's Lodge near the Whispering Woods, and buy the bow. Provide a progressed save with the rifle for review. |
| Bears can charge and knock down the player, with a red flash and camera shake. The player can drop a bag item. | Provide a progressed save and directions for the Whispering Woods at dusk or the Highland Slopes at dawn. The encounters are rare, so provide matching final-build footage if necessary. |
| Harpooning large sea creatures, including a whale, in a timed aiming sequence followed by a reel fight | Buy the small boat and survey the Ironhull Trawler wreck at the west pier to unlock free harpoon practice. Provide a progressed save for the Deep Trench encounter and matching footage of the whale sequence if necessary. |

Review the final build and enter the survey answers that match its actual frequency, presentation and imagery. Catch randomness and earned in-game coins are ordinary gameplay mechanics. Verify any final changes to monetization, communication, user content and audience fields before answering. For the German listing, complete Valve's questionnaire and confirm its age classification in the Steamworks rating check. The separate USK field is for a direct USK review of the distributed version. Use the Play IARC rating in the Play listing. [Steam Content Survey](https://partner.steamgames.com/doc/gettingstarted/contentsurvey) · [German age-rating requirements](https://partner.steamgames.com/doc/gettingstarted/contentsurvey/germany) · [German ratings check](https://partner.steamgames.com/healthcheck/missingratingforgermany/)

## Store graphics and video

| Asset | Export size or format |
| --- | --- |
| Header capsule | 920 × 430 px |
| Small capsule | 462 × 174 px |
| Main capsule | 1232 × 706 px |
| Vertical capsule | 748 × 896 px |
| Library capsule | 600 × 900 px |
| Library header | 920 × 430 px |
| Library hero | 3840 × 1240 px with no text. Keep key art within the 860 × 380 px safe area. |
| Library logo | Transparent PNG, 1280 px wide and/or 720 px tall |
| Shortcut icon | 256 × 256 or 512 × 512 px, PNG or ICO |
| App icon | 184 × 184 px, JPG |
| Screenshots | At least five actual gameplay screenshots. Capture at 1920 × 1080 when possible. |
| Gameplay trailer | Aim for 1920 × 1080, 30 or 60 fps, H.264 with AAC audio in MP4. |

Capture a village or pond view, a fish fight, a river or mountain location, the home collection, and the coast or offshore boat. Capture these from the release candidate with the gameplay HUD as appropriate. Use the game title and artwork on capsules, keep the small capsule title legible, and review each screenshot's suitability label. [Capsule rules](https://partner.steamgames.com/doc/store/assets/rules) · [Store graphics](https://partner.steamgames.com/doc/store/assets/standard) · [Library assets](https://partner.steamgames.com/doc/store/assets/libraryassets) · [Icons](https://partner.steamgames.com/doc/store/assets/community) · [Trailers](https://partner.steamgames.com/doc/store/trailer)

## Windows depot and review

- [ ] Record the AppID and Windows depot ID. Set the Windows launch executable to `Driftwood Cove.exe` once confirmed in the packaged depot.
- [ ] Upgrade the Electron runtime before cutting the release candidate. The current package targets Electron 33, which is outside the supported major versions. Install the pinned toolchain from its lockfile then build with `npm run build:win` in `desktop/`. [Desktop build guide](../../desktop/README.md) · [Electron support schedule](https://releases.electronjs.org/schedule)
- [ ] Verify the actual Windows package, including fresh launch, gameplay, matching keyboard and mouse controls, expected save path, quit and reopen, fullscreen, offline launch and bundled dependency notices. Measure minimum system requirements. Advertise Single-player. Add controller support, Steam Deck compatibility, Steam Cloud, achievements and extra platforms only after separate implementation or verification.
- [ ] Preview the verified Windows build using the [SteamPipe templates](steampipe/README.md). Give the uploader the required App Metadata permissions. Use the official Steamworks SDK ContentBuilder and keep credentials in Steam's sign-in flow. Test a private build branch before assigning the review candidate to the default branch. [SteamPipe upload guide](https://partner.steamgames.com/doc/sdk/uploading)
- [ ] Fill the Store Presence checklist, including description, artwork, screenshots, trailer, support contact, content questionnaire and tested system requirements. Submit store presence for review before submitting the build for review. Post Coming Soon only after approval and when the publisher is ready for the listing to be public.
- [ ] Submit the verified default-branch build and reviewer notes. Release after approval, after both timing requirements have elapsed, and at the publisher's planned release time. [Steam release process](https://partner.steamgames.com/doc/store/releasing)
