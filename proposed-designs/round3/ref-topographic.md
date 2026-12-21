# Ref: topographic (round 3)
Summary: a living survey map: fine contour lines that drift and rise under busy hours, on flat ground, with one signal color.

Contrast with round 2 (shots/topographic-today.png): a rendered 3D terrain photo strip over a blank page. Flat and static. Here the lines are the UI: drawn, thin, everywhere, and slowly moving.
## Palette
- Dark: ground #0e1514, raised ground #15201e, lines #2a3d39, index lines #4f6f68, water #2f6f86, accent (now, urgent) #ff7a3d, text #e6efec, text 2 #9fb3ad, text 3 #6b807a.
- Light: ground #e8efec, raised ground #f4f7f5, lines #b9cbc5, index lines #7fa39a, water #3d7f99, accent #e0592a, text #0b2b2a, text 2 #3f5a56, text 3 #5f7671 (body 4.5:1 on ground).
- One accent only. Elevation shades step the ground 3 to 5% per band, never a rainbow hypsometric ramp.
## Type
- UI: Inter Tight 400/500, 13 to 15 px, sentence case.
- Labels and coordinates: IBM Plex Mono 400, 11 to 12 px, uppercase, letter-spacing 0.08em.
- Headline: Inter Tight 600, 28 to 40 px, tight tracking. Numbers tabular.
## Lines, shapes, density, texture
- Contours 0.75 px; every 5th is an index line at 1.25 px with a small mono elevation label set into a gap in the line.
- Density follows data: lines crowd where hours are busy (steep), spread where time is free (flat). Elevation is load, not decoration.
- Panels are flat cut-outs with a 1 px line border and square corners; content sits on "plateaus" the lines flow around.
- Survey marks: thin crosshair ticks at the grid, a dashed transect for "now", benchmark triangles for deadlines.
- Texture: none or a faint 2% paper grain on light. No photos, no 3D renders, no drop shadows.
## Motion
- Contours drift as one slow field (a full cycle over 60 to 90 s), so the page breathes but never draws the eye.
- Lines near the pointer lift slightly and brighten (300 ms ease-out); a new event raises its hill over 600 ms.
- The "now" transect moves with the clock. Pause when hidden; reduced motion freezes the field in place.
## Recognizable
1. Hairline contours with labelled index lines across the whole ground.
2. Line density as a reading of how busy a time is.
3. Mono survey labels and coordinates against a soft sans.
## Avoid
1. Photo or 3D terrain images; stock topo wallpaper behind unrelated cards.
2. Multicolor elevation ramps or neon glow on every line.
3. Lines that cross text: keep labels on plateaus or in line gaps.
## Sources
- https://uxpilot.ai/labs/creative-direction-playground/contour-atlas
- https://21st.dev/@rmahammad/components/luminous-topography
- https://www.framer.com/marketplace/components/topographic-lines/
- https://mobbin.com/explore/sites/styles/topographic-design
- https://dribbble.com/nn_maps/shots
