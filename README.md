# The Cube

**Based on "The Cube" by DavidMichael Music / A Dark Matter Productions**

Live page: https://144davidmichael.github.io/the-cube/

## The universe

Dark Matter is a transmedia narrative: one story told across a novel, an album, a music video, a graphic novel and a short film. Every form is its own way in. Together they work as a metanarrative, a story that knows it is a story, and as speculative metafiction, where the line between the tale and the telling keeps moving.

## What is here

- **The alternate film:** *Dark Matter: The Cube*, a 12-minute hybrid short film in 4K, wrapped in original soundscapes. A man tells the story he spent most of his life forgetting: a boyhood dream of a bike, a rising sidewalk and a cube, a brush with death around thirty, two visions, and a yes. Three parts (The Dream, Be Not Afraid, Down by the Bayou) and the whole project distilled into one sitting. Watch it on YouTube: https://youtu.be/gLKQr2-q5Dg. Details in [films/dark-matter-the-cube.md](films/dark-matter-the-cube.md).
- **Music video:** "Down by the Bayou" (720p web copy in `assets/video/`). Watch the full 4K UHD version on YouTube: https://youtu.be/qS2OdhwOE9k
- **The novel:** *The Cube*, nine parts and thirty chapters, in a page-turning reader with an original instrumental score: https://144davidmichael.github.io/the-cube/reader.html. Plain text lives in [novel/THE_CUBE_NOVEL.md](novel/THE_CUBE_NOVEL.md).
- **The story:** a short, spoiler-light summary on the page.
- **Album:** fifteen tracks (fourteen songs plus one alternate take) with cover art, in a simple HTML5 player.
- **Coming soon:** the graphic novel.

## Structure

```
index.html          the page (plain HTML, CSS and JavaScript; no build step)
reader.html         the page-turning novel reader
reader-engine.js    page-turning engine (text pages now, graphic novel pages next)
reader-audio.js     underscore player (gapless loops, 2.5 s crossfades)
films/              notes on the alternate short film (the video itself lives on YouTube)
novel/              the novel: book.json (reader bundle), THE_CUBE_NOVEL.md and chapters/chapter-01.md to chapter-30.md
assets/video/       web copy of the music video
assets/audio/       album tracks (MP3)
assets/underscore/  five instrumental underscore loops for the reader (MP3)
assets/img/         album cover art (WebP)
assets/fonts/       Cormorant Garamond (SIL Open Font License 1.1)
```

Run locally with `python3 -m http.server` from this folder and open http://localhost:8000.

## Rights

© 2026 DavidMichael Music / A Dark Matter Productions. All rights reserved.
