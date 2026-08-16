# GPU Control

**A native Linux system monitor for developers.** GPU, CPU, memory, storage, thermals and power
in one window — plus the two things monitors usually leave out: it tells you when something is
actually wrong, and it installs your updates.

Built with Tauri, Rust and React. One binary, no Electron, no browser tab left open all day.

---

## Why

`nvidia-smi` in one terminal, `htop` in another, `sensors` in a third, and `journalctl` when
something feels off. GPU Control puts those in one place and adds a layer on top: it reads the
kernel ring buffer, classifies what it finds, and surfaces the entries that matter as a plain
list of issues.

It also notices the specific things that quietly cost you performance — such as an NVIDIA card
running under its maximum power limit while on AC.

## What it shows

| Tab | Contents |
|---|---|
| **Overview** | Live summary across every subsystem, with sparkline history |
| **GPU** | Vendor, driver, VRAM, temperature, utilisation, power draw vs. limit, graphics/memory clocks, performance state |
| **CPU** | Model, cores/threads, per-core frequency, temperature, utilisation, scaling governor |
| **Memory** | RAM used/free/available and swap pressure |
| **Storage** | Per-device usage by mount point |
| **Issues** | Classified kernel messages and detected misconfigurations |
| **Logs** | Kernel ring buffer, filtered and readable |
| **Updates** | Pending packages, install one or install all |
| **Controls** | Top processes and system actions |

## Hardware and distro support

Detected at runtime — nothing is hardcoded:

- **GPU** — NVIDIA via `nvidia-smi`, AMD via sysfs. Degrades gracefully when neither is present.
- **Distro** — Fedora/RHEL (`dnf`), Debian/Ubuntu (`apt`), Arch (`pacman`).
- **Privilege escalation** — prefers `pkexec`, falls back to `sudo`, then `doas`.
- **Battery** — shown on laptops, hidden on desktops.

## Install

```bash
git clone https://github.com/JavierPonzo/gpu-control.git
cd gpu-control
./setup.sh          # installs system deps for your distro, then the Rust + Node toolchain
npm run tauri dev   # or: npm run tauri build
```

`setup.sh` detects your package manager and pulls the WebKitGTK, librsvg, `lm_sensors` and
kernel-tools packages Tauri and the sensor readers need.

## Stack

```
Shell     Tauri 2 · Rust
Frontend  React · TypeScript · Vite
Sources   nvidia-smi · sysfs · /proc · lm_sensors · dmesg · dnf/apt/pacman
```

## Notes

Reading sensors needs no elevated privileges. Installing updates does — that is the only place
GPU Control asks for them, and it uses your system's own escalation tool rather than storing
anything.

## License

MIT
