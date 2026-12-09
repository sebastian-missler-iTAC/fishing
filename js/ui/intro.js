// Loading screen and start-of-game slideshow. The loading art (assets/art/loading.webp) is painted by the HTML + CSS alone, so it
// shows while the scripts load; `hideLoading()` fades it away once the title is ready. `play()` is the short Ken-Burns slideshow
// of real views of the world (assets/art/slide-*.webp, rendered from the game itself) shown when a game starts. It is skippable,
// costs nothing at load time (the pictures load when it plays and are precached for offline play) and never blocks: any failure
// resolves at once. `?nointro` skips it (tests).

const SLIDES = [
  { id: "village", caption: "Driftwood Village", pan: "a" },
  { id: "beach", caption: "The Sea Shore", pan: "b" },
  { id: "pier", caption: "Forest Lake Pier", pan: "c" },
  { id: "mine", caption: "The Old Mine", pan: "a" },
  { id: "lighthouse", caption: "The Lighthouse", pan: "b" },
];
const SLIDE_MS = 1700;      // each picture; the next one fades in over the last 450 ms
const FADE_MS = 450;
const LOADING_MS = 1500;    // the loading art opens the slideshow

export function createIntro() {
  const root = document.getElementById("intro");
  if (!root) return { hideLoading() {}, play: () => Promise.resolve() };
  const stage = root.querySelector(".intro-stage");
  const caption = root.querySelector(".intro-caption");
  const status = root.querySelector(".intro-status");
  const skip = root.querySelector(".intro-skip");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const disabled = new URLSearchParams(location.search).has("nointro");
  let playing = null;

  const fadeOut = () => new Promise(resolve => {
    root.classList.add("leaving");
    setTimeout(() => { root.hidden = true; root.classList.remove("leaving", "playing"); stage.replaceChildren(); resolve(); }, 520);
  });

  return {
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
        const art = [{ src: "assets/art/loading.webp", caption: "", pan: "d" }, ...slides.map(s => ({ src: `assets/art/slide-${s.id}.webp`, caption: s.caption, pan: s.pan }))];
        stage.replaceChildren();
        const frames = art.map(a => {
          const frame = document.createElement("div");
          frame.className = `intro-slide pan-${a.pan}`;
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
          if (reduced) frames[i].classList.add("still");
          caption.textContent = art[i].caption;
          caption.classList.toggle("on", !!art[i].caption);
          timer = setTimeout(() => (i + 1 < frames.length ? show(i + 1) : finish()), (i === 0 ? LOADING_MS : reduced ? 1200 : SLIDE_MS));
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
