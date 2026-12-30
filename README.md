# Garage to Gigawatt

A co-op data center tycoon game for the browser. Up to four friends share one company, start with one rack in a garage and grow it into a gigawatt campus.

## Play on Windows

1. Install [Node.js](https://nodejs.org) 22.18 or newer.
2. Get this repository: on GitHub choose **Code > Download ZIP** and unpack it, or use `git clone`.
3. Double-click `start.bat`. The first start installs and builds the game. Keep the window open while you play.
4. Open the address it prints. The invite code is in `config.json`.

To let friends join over the internet, follow [deploy/README.md](deploy/README.md).

The start screen can also open an example: a full campus with 80 racks. On your own server, type a company name and choose **Start with a full campus**.

Companies are saved in the `saves` folder, with backups. Copy that folder to move them to another PC. A company pauses when nobody is online.

## Controls

| Key | Action |
| --- | --- |
| W A S D, mouse | Walk and look |
| E | Open what you look at; hold to repair |
| C | Pull a cable from what you look at, lay it on the floor and connect it. On a rack, press it again to switch between power, coolant and network. You can also hold C and let go on the other machine |
| 1, 2, 3 | Shortcuts for power, coolant and network |
| U | Upgrade the rack you look at. The Racks tab upgrades all of them |
| G | Move a machine |
| K | Copy the machine you look at. A rack comes with its parts, job and cables |
| Y | Move the cable you look at between the floor and the trays. While building trays, it moves all cables up |
| T, in the shop | Order it as a crate and carry it in together, for a discount |
| H | High five |
| 4, 5, 6 | Wave, dance or cheer |
| Space | Jump, also onto low machines |
| L | AI lab, from level 2. In the lab, 1, 2 and 3 answer a question |
| N | The neighbours, from level 2. E at the right wall knocks |
| O | Orbit view, from level 13 |
| V | See your own robot |
| B | Shop |
| Tab | Mission Board: campaign, products, racks, expansion |
| Esc | Menu with settings and controls, or close a window |

## Good to know

- Cable trays (Shop, Trays tab, from level 2) hang from the ceiling. New cables run over them by themselves when a tray passes within 1.5 meters of both machines. Click on the floor while you pull a cable to keep it on the floor.
- Copy a whole rack with K. Parts, job and cables come along if a splitter on the same line has a free socket.
- The Racks tab divides racks over jobs. Regular customers (from level 5, Market tab) use the racks set to Rental.
- The neighbours play hardbass. Walk to the hatch in the right wall to see them. Knock back as often as they do and they stop, host their radio for free to become friends, or beat them in a bass battle with a speaker from the shop.
- Developers can release updates by themselves. Switch it on in the Products tab.

## Develop

    npm install
    npm run dev         # the page only, with solo mode
    npm run build       # one file, dist/index.html
    npm start           # the game server
    npm test            # rules and server
    npm run typecheck
    npm run balance     # plays the whole campaign automatically

`npm run playtest` plays with two real browsers and needs Playwright.

- `shared`: the rules, campaign and prices. The server and solo mode use the same code.
- `server`: multiplayer, invite code and saves.
- `client`: the 3D world and menus. All art and sound is made in code.
  The neighbours' hardbass is in `client/src/neighbours.ts`: about 3.5 minutes of music, then 100 seconds of quiet. The rules of the feud are in `shared/feud.ts`.
- `deploy`: Caddy config and steps for hosting at home.
