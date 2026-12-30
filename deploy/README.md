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
