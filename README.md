# Garage to Gigawatt

A co-op data center tycoon game for the browser. Friends start with one rack in a garage and grow it together.

Status: graphics test. You can walk around the garage and open a rack; building, money and multiplayer are not there yet.

    cd client
    npm install
    npm run dev      # play while editing
    npm run build    # makes one file, client/dist/index.html

- `client/src/world`: the room, machines, cables and workers. All art is made in code.
- `client/scripts/shots.mjs`: screenshots of the built client (needs Playwright).
- `deploy`: the Caddy config and steps for hosting at home.
