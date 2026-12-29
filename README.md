# Firelight 2

**A pixel-art horror game about keeping one fire alive.** Seven nights in one cabin. Each night something new comes to the house, and each of them wants something different from you.

**Play:** https://zach-shirley.github.io/firelight-2/

Runs in a browser on a computer or a phone. Best with sound, in the dark.

## The game

- **Seven nights, or a tighter three.** Or practise any one night by itself.
- **The fire is your light, your heat and your clock.** Let it sink to embers and the room goes with it.
- **Wood is outside.** So is everything else. Stand still when the wind stops.
- **Days between nights.** There is time for two things before dark, and never for all of them.
- **Five endings,** depending on who you let in and what you let go out.

The first [Firelight](https://github.com/Zach-Shirley/firelight) is a separate, simpler game with its own saves and scores.

## How it is made

Everything is drawn at 384 x 216 real pixels and lit live: the room was modelled in 3D, baked into colour, surface direction and light from each lamp, and put back together in a WebGL shader, so firelight falls properly on whoever is standing in it. The forest is a shader you walk through. The rules are a separate seeded engine that bots play thousands of times to tune the difficulty. Plain JavaScript, no framework, no build step.

Sounds are public domain (CC0) recordings from Freesound, listed in [SOUNDS.md](SOUNDS.md). The music is generated in the browser. Type is [VT323](https://fonts.google.com/specimen/VT323) (SIL Open Font License).

Designed by Zach Shirley, built with Claude Code.

All rights reserved. The source is public to read.
