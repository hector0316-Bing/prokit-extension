// Publishes the version written in manifest.json as a GitHub release with a zip to download.
//
//   1. Change "version" in manifest.json and commit.
//   2. node release.mjs
//
// The zip then downloads directly from
//   https://github.com/<owner>/<repo>/releases/download/v<version>/prokit-extension-<version>.zip
// and the Prokit.tech website picks the new version up on its own.
// Needs git and the GitHub CLI (gh), signed in.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const run = (cmd, args) => execFileSync(cmd, args, { cwd: here, encoding: 'utf8' }).trim();

const { version } = JSON.parse(fs.readFileSync(path.join(here, 'manifest.json'), 'utf8'));
const tag = `v${version}`;
const zip = `prokit-extension-${version}.zip`;

if (run('git', ['status', '--porcelain'])) throw new Error('There are uncommitted changes. Commit them first, so the zip matches the repository.');
if (run('git', ['tag', '--list', tag])) throw new Error(`Version ${version} is already released. Raise "version" in manifest.json first.`);

// The zip holds exactly the committed extension files (release tooling is left out, see .gitattributes).
run('git', ['archive', '--format=zip', '--prefix=prokit-extension/', '-o', zip, 'HEAD']);
run('git', ['tag', tag]);
run('git', ['push', 'origin', 'HEAD', tag]);
run('gh', ['release', 'create', tag, zip, '--title', `Prokit.tech extension ${version}`, '--notes', `Download **${zip}**, unzip it, then load the folder in chrome://extensions (Developer mode → Load unpacked).`]);
fs.rmSync(path.join(here, zip));
console.log(`Released ${tag}`);
