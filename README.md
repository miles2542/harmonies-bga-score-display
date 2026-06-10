# Harmonies Live Score Display

[![Firefox Add-on](https://img.shields.io/amo/v/bga-harmonies-live-score?style=flat-square&color=FF7139&label=Firefox%20addon)](https://addons.mozilla.org/en-US/firefox/addon/bga-harmonies-live-score/)
[![GitHub Release](https://flat.badgen.net/github/release/miles2542/harmonies-bga-score-display?color=00e5ff&label=Releases)](https://github.com/miles2542/harmonies-bga-score-display/releases/)

![Demo screenshot with score panel in active match](assets/active_match_with_score_panel.png)
*Note: Panel in demo enlarged intentionally for demo purpose, can configure so it's not obtrusive.*

A standalone Firefox extension to show a live scoring HUD overlay for Harmonies on Board Game Arena (BGA). You can:
- Resize the score panel
- Move the panel around as you wish
- Change the opacity of the panel so it's fully opaque or very transparent
- Customize score granularity (can choose to display full score breakdown, or just the total)
- Minimize and expand at will

Born out of annoyance because BGA doesn't show your live score breakdown during the game. 

This is a child component extracted from [a larger Harmonies game bot project](https://github.com/miles2542/harmonies-bot). Mostly built for personal use and sharing with friends.

## How to use
1. Load `manifest.json` as a temporary extension in Firefox (`about:debugging`).
2. Open a Harmonies game page on BGA.
3. Enjoy the real-time scoring grid.

## Development
Modify as needed, then run:
```bash
pnpm install
pnpm run build
```
Then install for personal use or sign/publish to stores and bam!
