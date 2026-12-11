# Output sizes

`--for <name>` sizes a still or clip for where it goes, in exact pixels. It replaces `--size` and `--scale`. Several names, comma-separated, render one file each, named `<out>-<name>.<ext>`:

```sh
node scripts/shoot.mjs page.html --focus '.menu' --for ig-portrait,ig-story,li-post,og --out shots/menu.jpg
node scripts/roll.mjs  page.html --focus '.menu' --for ig-reel --out shots/menu.mp4
node scripts/shoot.mjs --for list
```

Each size is a new shot, not a crop: the camera is re-framed for the shape, so check each one. The frame is composed with its long side at 1600 units whatever the output, so `--zoom` and `--at` mean the same across sizes.

## The sizes

| `--for` | Pixels | Ratio | Use |
|---|---|---|---|
| `ig-portrait` | 1080 × 1350 | 4:5 | Instagram feed. The safe portrait: accepted for scheduled posts and ads |
| `ig-tall` | 1080 × 1440 | 3:4 | Instagram feed. Matches the profile grid uncropped; not accepted for feed ads |
| `ig-square` | 1080 × 1080 | 1:1 | Instagram feed |
| `ig-landscape` | 1080 × 566 | 1.91:1 | Instagram feed. Takes the least room in the feed |
| `ig-story` | 1080 × 1920 | 9:16 | Instagram story |
| `ig-reel` | 1080 × 1920 | 9:16 | Instagram reel |
| `li-post` | 1200 × 627 | 1.91:1 | LinkedIn landscape post and link preview |
| `li-square` | 1080 × 1080 | 1:1 | LinkedIn feed, carousel slide |
| `li-portrait` | 1080 × 1350 | 4:5 | LinkedIn feed, carousel slide. The most feed height |
| `li-video` | 1920 × 1080 | 16:9 | LinkedIn video |
| `li-banner` | 1584 × 396 | 4:1 | LinkedIn personal cover |
| `x-post` | 1200 × 675 | 16:9 | X in-feed image |
| `x-square` | 1080 × 1080 | 1:1 | X in-feed image |
| `x-card` | 1200 × 628 | 1.91:1 | X link card |
| `x-header` | 1500 × 500 | 3:1 | X profile header |
| `x-video` | 1280 × 720 | 16:9 | X video |
| `vertical` | 1080 × 1920 | 9:16 | TikTok, YouTube Shorts, any vertical video |
| `yt-thumb` | 1280 × 720 | 16:9 | YouTube thumbnail |
| `fb-post` | 1200 × 630 | 1.91:1 | Facebook link and feed image |
| `pin` | 1000 × 1500 | 2:3 | Pinterest pin |
| `threads` | 1080 × 1350 | 4:5 | Threads and Bluesky portrait post |
| `og` | 1200 × 630 | 1.91:1 | Open Graph link preview (`og:image`) |
| `hero` | 2400 × 1500 | 8:5 | Web hero, sharp at 1200 px wide on a 2x screen |
| `hero-wide` | 3200 × 1800 | 16:9 | Web hero, sharp at 1600 px wide on a 2x screen |
| `hd` | 1920 × 1080 | 16:9 | Slides and video |
| `4k` | 3840 × 2160 | 16:9 | 4K video and large displays |

Video encoders need even dimensions, so a clip at `li-post` is 1200 × 628 and at `x-post` 1200 × 676. Platforms recompress everything: export stills as high-quality JPEG or PNG and let them do it once.

## Where the subject goes

Vertical formats are drawn over by the app. The presets place the subject clear of it unless `--at` says otherwise:

- **Story** (`ig-story`): the top 14% holds the account and progress bar, the bottom 20% the reply field. Subject at 0.5, 0.44.
- **Reel and vertical video** (`ig-reel`, `vertical`): the bottom 35% holds the caption and the right edge the buttons. Subject at 0.5, 0.4, and keep words out of the right 6%.
- **Grid**: a 4:5 feed post is cropped to 3:4 on the profile grid, so keep the subject within the central 3:4.
- **Banners** (`li-banner`, `x-header`): the profile photo covers the lower left. Subject at 0.6, 0.5.

## Framing by shape

- **Tall frames** want the subject wider than half the frame, or the tilted UI ends above the frame's foot and empty ground shows (`ground:`). The automatic zoom does this; expect a popover to span most of a story's width. A page captured at a taller `--viewport` (say `1200x1500`) gives a tall frame more UI to show.
- **Banners** suit a subject that is itself wide: a row, a toolbar, a line of code. A popover in a 4:1 frame is either cut or surrounded by ground.
- **One subject, several shapes**: start with the tightest (the story or the banner). A subject that works there works everywhere.

## How current these are

The sizes were checked against published platform guides in December 2026. Instagram's 3:4 and 4:5, LinkedIn's 1.91:1 link image, X's 16:9 image and 3:1 header, 9:16 for stories, reels and shorts, and 1200 × 630 for Open Graph are agreed across them. Guides disagree on the LinkedIn company cover (not offered here), the pixel size of X cards (the ratio is agreed), and safe-zone percentages by a few points. Platforms change these without notice: check the platform's own preview before publishing.
