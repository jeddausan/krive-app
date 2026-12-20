# Fetal development 3D models

One compressed GLB per pregnancy week, shown in the app under Baby > "View in 3D".

## Add or replace a model (no code changes)
1. Export the model as a **GLB**. Draco or meshopt compression is supported. Aim for under 8 MB per week so it loads on slow phones.
2. Name it `week-01.glb` ... `week-40.glb` and put it in this folder (`app/models/fetus/`).
3. Commit and push. Phones pick the new file up the next time they open that week.
4. Replacing a file with the same name? Phones may keep the old copy for a short while. Set `"v": "2"` (any new value) for that week in `manifest.json` to force a fresh download.

Different weeks can have different sizes and proportions. The viewer centres each model and frames the camera automatically. Optional per-week tweaks go in `manifest.json`:
`"camera": { "azimuth": 20, "polar": 80, "distanceScale": 1 }`.

## Using another file name or a CDN
In `manifest.json` set that week's `"model"` to the file name, or to a full `https://` link.

## Check what is uploaded
```
node tools/check-fetus-models.mjs
```
It lists every week as present or missing and checks each file is a valid GLB.

## Weeks without a model
The viewer shows a clear "3D model not uploaded yet" panel. It never substitutes a made-up fetus.

## Text
`manifest.json` also holds the stage, length, weight and milestones for each week. It is general educational text and should be reviewed by a clinician.
