# Scorched Earth Web Game

A browser-based, turn-based artillery game built with plain HTML, CSS, and vanilla JavaScript using the HTML5 Canvas API. Take control of your tank, account for the wind, and adjust your angle and power to defeat the CPU opponent on procedurally generated destructible terrain!

## Features

- **Procedural Destructible Terrain**: The battlefield is randomly generated each round and physically deforms when hit by weapons.
- **Weapon Arsenal**: Choose from 5 different weapons with unique physical properties:
  - **Standard**: Your reliable everyday explosive.
  - **Heavy**: High damage, massive crater, heavy gravity.
  - **Dirt Bomb**: Rebuilds terrain instead of destroying it.
  - **Bouncer**: Bounces off the ground before exploding.
  - **Cluster**: Splits into multiple smaller explosives mid-air.
- **Dynamic Environment**: Features changing wind conditions that affect projectile trajectories and various wall boundary modes (Open, Bounce, Wrap, Solid).
- **CPU AI**: Play against an automated opponent that dynamically calculates its shot trajectory.
- **Dynamic Taunts**: Tanks automatically taunt their opponents upon scoring a direct hit.
- **Procedural Sound Effects**: Utilizes the Web Audio API to generate dynamic sound effects without external audio files.

## How to Play

### Controls
You can play using the on-screen UI controls or keyboard shortcuts:
- **Arrow Left / Right**: Adjust barrel angle.
- **Arrow Up / Down**: Adjust firing power.
- **Spacebar**: Fire weapon.

### Gameplay
1. Select your desired weapon from the dropdown.
2. Check the wind indicator at the top center of the screen.
3. Adjust your angle and power.
4. Click **Fire** (or press Space) and watch the shot.
5. The CPU will automatically take its turn after yours.
6. The first to reduce their opponent's health to 0 wins the round! Click "Next Round" to generate a new battlefield.

## Local Development

The game runs entirely in the browser and requires no build steps or dependencies.

To play locally, you can use any simple HTTP server. For example, if you have Python installed, navigate to the project directory in your terminal and run:

```bash
python3 -m http.server 8000
```
Then open your browser and navigate to `http://localhost:8000`.

## Deployment

Because this project uses relative paths and zero build tools, deploying it is as simple as copying the files.

To deploy it as a sub-directory on an existing website:
1. Create a folder (e.g., `/scorchedearth/`) on your web server.
2. Upload `index.html`, `styles.css`, and `game.js` into that folder.
3. Access it via `yourwebsite.com/scorchedearth/`.

Enjoy blowing stuff up!
