# G3-topo-drift: Topographic exploration, motion first
Common: .agents/tasks/G3-COMMON.md. Sheet: proposed-designs/round3/ref-topographic.md. Starting point to read (not copy): variants/topographic/ (terrain/, Landscape.tsx) and its screenshots.
Idea: the land is alive with the day. Contours drift very slowly; the ground's height comes from real data (busier hours and days raise it, each open to do is a small peak, a done to do settles). Hover or focus anywhere lights the contour at that elevation and names what made it. Minimal chrome, generous space, one focal point per page.
Map: the five workspaces as rises whose height is live memory; Today at the center. Today: the day as a slowly shifting ridge, events as raised ground, free time as flat water-level calm, now as a light line. Notes: quiet reading page; the open note's workspace contour faint behind it.
Themes: Alpine (light) and Night (dark), refined from the existing palettes.
Motion budget: drift under 1 px per second, off under reduced motion; recompute only on data change; idle CPU near zero.
