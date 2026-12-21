# Previous-series clips

The "Previous series" section shows each series as a row of clips that loop like GIFs: muted, with no controls.
**Series 1** drifts right, **Series 2** drifts left and **Series 3 & 4** (`series-3-4/`) drifts right.

## Adding clips

Drop the files into the series folder and number them from 1. Each number can be a clip (`N.mp4`) or a photo (`N.jpg`):

```
videos/
  series-1/   1.mp4  2.mp4  3.mp4  …  10.mp4
  series-2/   1.mp4  2.mp4  3.mp4  …
  series-3-4/ 1.mp4  2.jpg  3.mp4  4.jpg  …
```

- The page finds the clips by itself. It counts up from `1` (trying `.mp4`, then `.jpg`) and stops at the first missing number, so don't skip any.
- There's no fixed number: 3, 8 or 10 all work. Up to 30 per series are read, which is `CONFIG.maxClipsPerSeries` in `index.html`.
- A series whose folder is empty isn't shown. Its row appears as soon as `1.mp4` is there.

## Originals

Put full-size phone videos and photos in the series' `originals/` folder (for example `videos/series-2/originals/`).
They're kept in Git as the source copies, but `.vercelignore` keeps them out of deployments, so the live site stays light. The page only uses the converted `N.mp4` clips.

## Format

- **MP4 (H.264)**, about **2 seconds**, **no audio**
- Portrait **4:5** fits the tiles best. Other shapes are cropped to fill the tile.
- Keep each file **under ~1.5 MB** (around 720 px wide), so the page stays fast

To convert a clip with [ffmpeg](https://ffmpeg.org): take 2 seconds, crop to 4:5, 720 px wide, and remove the sound:

```bash
ffmpeg -i input.mov -t 2 -an -vf "crop=ih*4/5:ih,scale=720:-2" -c:v libx264 -crf 26 -preset slow -movflags +faststart 1.mp4
```

For a photo: crop to 4:5 and make it 720 px wide.

```bash
ffmpeg -i input.jpg -vf "crop='min(iw,ih*4/5)':'min(ih,iw*5/4)',scale=720:-2" -q:v 4 2.jpg
```
