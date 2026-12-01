# Prokit.tech — Chrome extension

Captures the job posting you are viewing, tailors a profile's resume to it and downloads the PDF. It works with a Prokit.tech account.

## Install

1. Download the zip of the version you want from the [releases](../../releases) (the newest is at the top) and unzip it.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the unzipped `prokit-extension` folder.
3. Open a job posting, click the Prokit.tech icon and sign in.

To update, download the newer zip, replace the folder and press the reload button on the extension in `chrome://extensions`.

## Release a new version

1. Raise `"version"` in `manifest.json` and commit the changes.
2. Run `node release.mjs` (needs git and the GitHub CLI, signed in).

That tags the commit, builds `prokit-extension-<version>.zip` and publishes it. The zip downloads directly from:

```
https://github.com/<owner>/<repo>/releases/download/v<version>/prokit-extension-<version>.zip
```

## Server address

The server the extension talks to is `API_URL` at the top of `popup.js`.

## Puzzles while you wait

While a resume is being written (three to five minutes), the panel offers **Play a small puzzle while you wait** under the progress bar. It is optional and closed by default. Ten small games: Slide (4 by 4, by click or arrow keys), Lamps, Pairs, Towers, Crossing, Rows, Dice, Bowling, Sling and Mines (`puzzles.js`). A game in progress stays on screen when the resume arrives; the PDF still downloads by itself.
