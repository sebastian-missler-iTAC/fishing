// Loading screen and start-of-game slideshow. The loading art (assets/art/loading.webp) is painted by the HTML + CSS alone, so it
// shows while the scripts load; `hideLoading()` fades it away once the title is ready. `play()` is the short slideshow of real
// views of the world (assets/art/slide-*.webp, ultrawide captures of the game itself) shown when a game starts: no zoom, each
// picture only slides sideways (alternating direction) and crossfades into the next. It is skippable,
// costs nothing at load time (the pictures load when it plays and are precached for offline play) and never blocks: any failure
// resolves at once. `?nointro` skips it (tests).

const SLIDES = [
  { id: "village", caption: "Driftwood Village" },
  { id: "beach", caption: "The Sea Shore" },
  { id: "pier", caption: "Forest Lake Pier" },
  { id: "mine", caption: "The Old Mine" },
  { id: "lighthouse", caption: "The Lighthouse" },
];
const SLIDE_MS = 2600;      // each picture; the next one fades in over the last 450 ms
const FADE_MS = 450;
const ART_RATIO = 2880 / 1080; // the pictures are ultrawide, so they have room to slide on a 16:9 screen
const MAX_SLIDE = 0.14;     // the slide covers at most this share of the picture's width (a slow drift)

export function createIntro() {
  const root = document.getElementById("intro");
  if (!root) return { hideLoading() {}, progress() {}, play: () => Promise.resolve() };
  const stage = root.querySelector(".intro-stage");
  const caption = root.querySelector(".intro-caption");
  const status = root.querySelector(".intro-status");
  const swim = root.querySelector(".intro-swim");
  const skip = root.querySelector(".intro-skip");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const disabled = new URLSearchParams(location.search).has("nointro");
  let playing = null;
  let shown = 0;

  const fadeOut = () => new Promise(resolve => {
    root.classList.add("leaving");
    setTimeout(() => { root.hidden = true; root.classList.remove("leaving", "playing"); stage.replaceChildren(); resolve(); }, 520);
  });

  return {
    /** Real boot progress: the fish swims to `fraction` (0-1, never backwards) and the status shows the step. */
    progress(fraction, label) {
      if (playing || root.hidden) return;
      shown = Math.max(shown, Math.min(1, fraction));
      swim?.style.setProperty("--p", shown);
      if (label) status.textContent = label;
    },

    /** Boot finished: reveal the title screen underneath. */
    hideLoading() {
      if (playing || root.hidden) return;
      status.textContent = "";
      fadeOut();
    },

    /** The slideshow. Resolves when it ends or is skipped; the caller starts the game after that. */
    play() {
      if (disabled || playing) return Promise.resolve();
      playing = new Promise(resolve => {
        const pick = SLIDES.slice(1).sort(() => Math.random() - 0.5).slice(0, 3);
        const slides = [SLIDES[0], ...pick];
        const art = slides.map(s => ({ src: `assets/art/slide-${s.id}.webp`, caption: s.caption }));
        // The picture fills the height (never scaled up to move); the room beside the screen is what it slides through, in % of its own width.
        const imgW = Math.max(innerWidth, innerHeight * ART_RATIO);
        const room = 1 - innerWidth / imgW, travel = Math.min(room, MAX_SLIDE);
        stage.replaceChildren();
        const frames = art.map((a, n) => {
          const frame = document.createElement("div");
          frame.className = "intro-slide";
          const mid = (room / 2) * 100, half = (travel / 2) * 100; // centred, then drifting left or right
          frame.style.setProperty("--mid", `${-mid}%`);
          frame.style.setProperty("--from", `${-(mid + (n % 2 ? half : -half))}%`);
          frame.style.setProperty("--to", `${-(mid + (n % 2 ? -half : half))}%`);
          frame.style.setProperty("--pan-ms", `${SLIDE_MS + FADE_MS}ms`);
          const img = new Image();
          img.alt = "";
          img.decoding = "async";
          img.src = a.src;
          frame.append(img);
          stage.append(frame);
          frame.ready = img.decode().catch(() => {}); // a picture is only shown once it is decoded (no dark flash)
          return frame;
        });
        root.hidden = false;
        root.classList.remove("leaving");
        root.classList.add("playing");
        status.textContent = "";
        skip.hidden = false;
        let timer = 0, done = false;
        const show = async i => {
          if (i > 0) await Promise.race([frames[i].ready, new Promise(r => setTimeout(r, 900))]);
          if (done) return;
          frames.forEach((f, n) => f.classList.toggle("on", n === i));
          if (!reduced) frames[i].classList.add("moving"); // keeps drifting while it fades out
          caption.textContent = art[i].caption;
          caption.classList.toggle("on", !!art[i].caption);
          timer = setTimeout(() => (i + 1 < frames.length ? show(i + 1) : finish()), (reduced ? 1400 : SLIDE_MS));
        };
        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          removeEventListener("keydown", onKey, true);
          skip.removeEventListener("click", finish);
          root.removeEventListener("pointerdown", finish);
          fadeOut().then(() => { playing = null; resolve(); });
        };
        const onKey = e => {
          if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
          e.preventDefault();
          e.stopImmediatePropagation();
          finish();
        };
        addEventListener("keydown", onKey, true);
        skip.addEventListener("click", finish);
        root.addEventListener("pointerdown", finish);
        show(0);
        skip.focus({ preventScroll: true });
      });
      return playing;
    },
  };
}
