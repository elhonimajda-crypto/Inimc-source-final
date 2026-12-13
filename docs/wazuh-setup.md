# Connecting servers and routers through Wazuh

LNIMC doesn't log into devices or change their configuration. Logs are collected by **Wazuh**, a free, open-source SIEM/XDR that runs on your own network, and LNIMC reads them in two ways:

- It **reads** Wazuh through an account limited to reading only.
- It **receives** critical alerts instantly through a webhook.

This design is deliberate:

- An internet-hosted platform can't reach syslog or SNMP on a private network directly, so the collector has to run inside your network.
- Device passwords and SSH keys stay inside your network.

```
Servers (Wazuh agent) ─┐
Routers / firewalls ───┼─ syslog/TLS ─► Wazuh manager (your server) ─► LNIMC
Suricata / Zeek ───────┘                    │  ▲                          (HTTPS)
                                            │  └── read-only API, every 5 min
                                            └──── webhook for level ≥ 10, instantly
```

Check commands against the official documentation for your Wazuh version: https://documentation.wazuh.com

## 1. Install Wazuh (about 30 minutes)

- **Server.** One Ubuntu 22.04/24.04 server inside your network with 4 CPU cores, 8 GB of memory and 50 GB of disk.
- **Install.** The all-in-one install is:

```bash
curl -sO https://packages.wazuh.com/4.x/wazuh-install.sh && sudo bash ./wazuh-install.sh -a
```

- **After it finishes.** Write down the admin password it prints. The Wazuh dashboard opens at `https://<server-ip>`.

## 2. Connect devices

| Device          | How                                                                                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Linux server    | Wazuh dashboard → Agents → Deploy new agent → Linux, then run the command it shows on the server                                                                   |
| Windows server  | Same page → Windows; run the command in PowerShell as administrator                                                                                                |
| MikroTik        | `/system logging action add name=wazuh target=remote remote=<wazuh-ip> remote-port=514` then `/system logging add topics=info,warning,error,critical action=wazuh` |
| Cisco IOS       | `logging host <wazuh-ip>` and `logging trap informational`                                                                                                         |
| Fortinet        | `config log syslogd setting` → `set status enable` → `set server <wazuh-ip>` → `end`                                                                               |
| Suricata / Zeek | Install the Wazuh agent on the sensor and add its `eve.json` / Zeek logs as `<localfile>` entries                                                                  |

**Accept syslog on the Wazuh manager.** Add this to `/var/ossec/etc/ossec.conf`, allowing only your device addresses:

```xml
<remote>
  <connection>syslog</connection>
  <port>514</port>
  <protocol>udp</protocol>
  <allowed-ips>10.0.0.0/24</allowed-ips>
</remote>
```

Then restart the manager: `sudo systemctl restart wazuh-manager`.

**Access and approval rules**

- Device accounts used for monitoring are read-only.
- Only add devices the center is authorized to monitor.
- LNIMC never sends commands to devices. Any change to a device is made by a person after approval.

## 3. A read-only account for LNIMC

1. In the Wazuh dashboard, go to Security → Users and create the user `lnimc-reader`.
2. Map it to a role that only has `agent:read`, `rules:read` and `alerts:read`. It gets no write permissions.
3. Make the Wazuh API (port 55000) reachable from the internet only through HTTPS. Use a reverse proxy or a tunnel such as Cloudflare Tunnel, and limit access to LNIMC's addresses.
4. In Lovable → Settings → Secrets, add these three secrets (never put them in the code):
   - `WAZUH_API_URL`
   - `WAZUH_API_USER`
   - `WAZUH_API_PASSWORD`

## 4. Send critical alerts instantly

On the Wazuh manager, add this to `ossec.conf`:

```xml
<integration>
  <name>custom-lnimc</name>
  <hook_url>https://<your-lnimc-site>/api/ingest/wazuh</hook_url>
  <level>10</level>
  <alert_format>json</alert_format>
</integration>
```

The receiving endpoint, the `LNIMC_INGEST_TOKEN` it checks, and the 5-minute polling job come in the database phase (see `docs/lovable-prompts.md`, step 3). They need the database to store the events.
