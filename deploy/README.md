# Hosting at home

    friends -> game.riskybois.nl -> router -> Caddy (Proxmox LXC) -> game server (Windows PC, port 3000)

Start the game on the PC with `start.bat`. While it is not running, Caddy answers with a 502 error.

1. **DNS:** point an A record for `game.riskybois.nl` at your home's public IP address. If that address changes, use dynamic DNS. Add an AAAA record only if IPv6 reaches the LXC.
2. **Router:** forward TCP ports 80 and 443 to the LXC, not to the Windows PC. Do not forward port 3000.
3. **Windows PC:** give it a fixed local IP address in the router.
4. **Caddy:** add the block from `Caddyfile` with that address in it, then run
   `caddy validate --config /etc/caddy/Caddyfile` and `systemctl reload caddy`.
5. **Windows firewall:** let only the LXC reach the game. In PowerShell as administrator, with the LXC's address:

       New-NetFirewallRule -DisplayName "Garage to Gigawatt" -Direction Inbound -Protocol TCP -LocalPort 3000 -RemoteAddress <LXC-IP> -Action Allow

Caddy gets the HTTPS certificate by itself once steps 1 and 2 are done.

Friends open `https://game.riskybois.nl` and type the invite code from `config.json` on the PC. To change the code, edit that file and start the game again.

## Password and protection against floods

- **Password:** nobody gets past the start screen without the invite code. You can set your own in `config.json`; use at least 8 characters. After 8 wrong codes a visitor has to wait five minutes.
- **HTTPS:** Caddy encrypts everything between your friends and your home.
- **Small floods:** the game server limits connections, page loads and messages for every visitor, and the total number of connections. An idle visitor without a code is dropped after 10 seconds.
- **A real DDoS attack:** no program on your PC or in the LXC can stop one, because the traffic fills your home connection before it gets there. For that you need a service in front of your home.

### Option A, recommended: Cloudflare Tunnel

The LXC makes an outgoing connection to Cloudflare. You open no ports, visitors don't see your home's IP address, and Cloudflare takes the attack. The DNS of your domain must be managed by Cloudflare.

1. Create a tunnel in the Cloudflare dashboard and install `cloudflared` in the LXC with the command it shows.
2. Add the public hostname `game.riskybois.nl` with service `http://<PC-IP>:3000`. This replaces the Caddy block for the game.
3. Turn on WebSockets for the domain under Network.
4. Remove the forwards of ports 80 and 443 in the router if nothing else needs them.

### Option B: keep Caddy, with Cloudflare in front

1. Let the DNS record of `game.riskybois.nl` go through the Cloudflare proxy, and turn on WebSockets.
2. Tell Caddy which visitors come through Cloudflare. Put this at the very top of the Caddyfile, with every range from https://www.cloudflare.com/ips/ :

       {
           servers {
               trusted_proxies static <cloudflare ranges>
               client_ip_headers Cf-Connecting-Ip
           }
       }

3. Let the router or firewall accept ports 80 and 443 only from those ranges. Otherwise an attacker who knows your home's IP address can go around Cloudflare. The address may also still be in old DNS records.
