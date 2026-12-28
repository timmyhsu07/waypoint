# Cyber, fixed

One design in place of Cyber + Mono and Cyber + code (E7 in `docs/build-0.19-prompt.md`). This page shows seven pages in three or four versions each, live and with sample data, to pick from.

- `python3 build.py out.html` builds it; it needs `frontend/node_modules`.
- `scenes.ts`: the pictures. Planets, Moon and Sun stand where they really are (checked against PyEphem for 14 December 2026: within half a degree). `land.ts`: land on a 3 degree grid, from Natural Earth 1:110m, public domain.
- `ui.ts`: frames, buttons, to do rows, the day bar, the logo. `pages.ts`: the versions. `main.ts`: the picker.
