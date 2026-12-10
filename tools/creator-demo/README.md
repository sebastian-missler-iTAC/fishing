# Driftwood Cove character creator

Run `node tools/serve.mjs 8090` from the repository root and open [the demo](http://localhost:8090/tools/creator-demo/). Drag the preview (or focus it and use the arrow keys) to turn it. The round arrow starts a turntable. Part sheet lays out the current shapes and layers and rotates them together. Export JSON downloads the current look. The demo and the game share their catalogue and model builders. The demo keeps its edits in memory.

## Research notes

1. Animal Crossing lets any starting style use any hairstyle. The first prototype shared the catalogue. The integrated version gives each body its own shapes and uses the same colour palettes for both. [Nintendo support](https://es-americas-support.nintendo.com/app/answers/detail/a_id/45743/)
2. Animal Crossing’s face and head choices still read at a tiny scale. The demo gives eyes strong outlines and uses a restrained set of freckles, smiles, and brows. [Character analysis](https://ojs.unikom.ac.id/index.php/artic/article/download/21321/6041)
3. Stardew Valley picks a clothing shape separately from the farmer’s colour. The demo presents cuts and dyes on their own rows. [Stardew Valley Wiki](https://stardewvalleywiki.com/The_Player)
4. Stardew Valley treats shirts, pants, and hats as distinct items. The demo exposes these slots and gives one-piece outfits control of the lower garment. [Tailoring reference](https://stardewvalleywiki.com/Tailoring)
5. A Short Hike’s small character stays legible against a complicated landscape. The demo pushes hair contours, sleeve lengths, hems, and soles before spending triangles on stitching. [A Short Hike](https://adamgryu.itch.io/a-short-hike)
6. Spiritfarer’s team used Stella’s hat to sharpen her silhouette. The demo adds genuinely different crown and brim profiles and gives the hair an equally readable side view. [Thunder Lotus designer Q&A](https://www.reddit.com/r/Games/comments/hbh022/)
7. Spiritfarer’s acting sells personality through a few clear gestures. The demo includes a wave and restrained idle motion so you can judge each face and outfit in motion. [Thunder Lotus animation interview](https://www.toonboom.com/thunder-lotus-games-on-animating-the-afterlife-in-spiritfarer)
8. Hogwarts Legacy separates body presets, complexion, and wardrobe slots. The demo adjusts body proportions as a set and lets face and clothes vary independently. [Creator Kit guide](https://support.curseforge.com/support/solutions/articles/9000263556-hogwarts-legacy-creators-basic-instructions)
9. A Three.js modular creator swaps heads, upper garments, lower garments, and shoes on a common rig. The demo builds anatomy, face, hair, hats, and fitted garment layers around explicit pivots and also presents the pieces individually. [Modular creator demo](https://discourse.threejs.org/t/how-to-make-customable-character-with-three-js/39477)
10. Alebrije rebuilds a poseable avatar from a compact versioned definition. The demo exports stable option IDs and hex colours, with studio camera and pose controls kept out of the payload. [Alebrije](https://github.com/GHEgar/alebrije)

## Wardrobe behaviour

Dresses and overalls have their own lower shapes. The bottom style you picked returns when you switch back to a separate top. Bottom colour still dyes part of the one-piece outfit. Selecting a body loads its starter look, with confirmation-free switching back to any edits you made on that body during the current session.


## Screenshots and mesh budget

[Girl starter](shots/girl.png), [guy starter](shots/guy.png), [part sheet](shots/part-sheet.png), [wave](shots/wave.png).

The mesh count excludes the stand and includes alternate blink geometry. The part sheet exposes the anatomical forms that long clothing covers. Longer hair follows the head, and skirts and dresses have fixed hems. The three poses use articulated groups with no cloth deformation.
