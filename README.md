# Cat Night Shift

[![Format: PNG 1024×1024](https://img.shields.io/badge/format-PNG%201024%C3%971024-2563eb)](https://make.fun/competitions/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5)
[![Renderer: Node zlib](https://img.shields.io/badge/renderer-Node%20zlib-16a34a)](https://make.fun/competitions/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5)
[![Dependencies: none](https://img.shields.io/badge/dependencies-none-f59e0b)](https://make.fun/competitions/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5)

![A sleepy orange cat cashier working the night shift](output/entry.png)

Miso the orange cat is holding down the 3 AM register: employee cap and apron on, coffee steaming, tuna snack ready, moon outside the shop window, and one comic speech bubble asking, “STILL AWAKE?” while little Z's drift away.

## Bounty

Built for the make.fun bounty: [One image: a cat working the night shift at a convenience store](https://make.fun/competitions/u-gemsen-one-image-a-cat-working-the-night-shift-at-a-025e94c5).

## How it works

`main.ts` draws the entire 1024×1024 scene programmatically into an RGBA pixel buffer — gradient night wall, shop window and moon, stocked shelves, hanging lamps, the cat cashier, counter, register, coffee, and speech bubble. It then encodes a valid PNG from scratch with a hand-written CRC32/chunk writer and Node's built-in `zlib` deflate. No image assets and no external dependencies.

## Run

```bash
node main.ts
```

This regenerates `output/entry.png` (1024×1024 PNG, under 1 MiB).
