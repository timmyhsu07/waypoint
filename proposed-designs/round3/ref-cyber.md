# Ref sheet: cyber (round 3)

Summary: pale-blue bloom light on black, like 80s film title cards on a CRT, with one magenta sun and a VHS on-screen display for the live readouts.

## What the two pins share
- Light, not ink: every mark is a glowing source on near-black. Glow is soft bloom, not a hard neon stroke.
- One cool hue family (ice blue to navy) carries everything; a single hot accent sits apart.
- Text is set like credits or a tape deck: small caps lines, wide letterspacing, sparse.
- Logo sheet adds: outline and extruded (3D block) letterforms, rounded pill shapes, tiny legal copy, generous black space.
- Wave pin adds: chunky pixel art, horizontal scanlines across all of it, the magenta sun with gaps, VHS OSD text (PLAY, a timecode, vertical label in a thin box, a stamp in the corner).

## Palette (sampled)
- Ground #0c0607 (warm black), panel #141a29, deep panel #030231 (VHS navy, for one or two regions only).
- Text: core #daf2fa (17:1), secondary #8fb4e6 (9:1), dim #6c8fbe (6:1). Lines and halos #334c7d (2.4:1, never for text).
- Accent: magenta #ff2e7a (5.7:1) for one thing at a time: now, due, alert. #d8106a for fills only.
- OSD green #45ff7a (15:1), only for the transport/status line (PLAY, REC, a timecode). Lilac #b59fc4 (8:1) for quiet tags.

## Type
- Display and labels: Michroma or Orbitron (wide geometric caps), 600, uppercase, letterspacing 0.12em, 14 to 28 px.
- Body: Space Grotesk or Chakra Petch, 400/500, sentence case, 13 to 15 px.
- OSD and numbers: VT323 or Silkscreen at 16 px and up (pixel faces get unreadable below that); tabular digits.
- Small caps credit lines at 12 px minimum, #8fb4e6, never the dim tone.

## Line, shape, density, texture, motion
- Lines: 1 px outlines with rounded joins, like the Miami and NAOKI marks. Pills and rounded rects, not chamfers.
- Depth: one extruded offset (2 to 4 px, darker blue) on headings or the wordmark only.
- Density: sparse, centered blocks with wide black gutters; lists stay compact inside them.
- Texture: bloom via layered text-shadow/blur on bright text only; horizontal scanlines (2 px period, 6 to 10% opacity) over the whole frame; pixel stepping only for small art (sun, icons).
- Motion: VHS only on change: a value that updates gets a 150 ms horizontal tear or chroma offset, then rests. No idle flicker. Reduced motion: none.

## Adapting cyber-hud to these pins
- Keep real readouts (load, time, memory, tokens), but show them as a VHS OSD: corner-anchored text like `PLAY ▶  00:00:15`, not boxed gauges.
- Swap corner brackets for thin rounded outlines and a vertical label in a hairline box (the wave pin's side tag).
- Cyan-on-black with hard brackets reads as generic sci-fi; these pins are softer, warmer, retro (bloom, pixel, tape), not military.

## Recognizable
1. Bloomed ice-blue type on warm black, with an extruded wordmark.
2. One magenta striped sun or dot as the single hot mark.
3. OSD corner text with a live timecode and a vertical boxed label.

## Avoid
1. Rainbow neon, multiple accent hues, or magenta used as a second body color.
2. Glow on small text or on everything (blurs body text; kills contrast).
3. Constant flicker, rolling noise or fake glitch, and fake serials like the pin's "NO. 21025".
