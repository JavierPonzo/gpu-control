#!/bin/bash
set -e

echo "=== GPU Control Setup ==="

# Detect distro
if [ -f /etc/os-release ]; then
    . /etc/os-release
    DISTRO=$ID
else
    echo "Cannot detect distro"; exit 1
fi

echo "Detected: $PRETTY_NAME"

# Install build dependencies
case $DISTRO in
    fedora|rhel|centos|rocky)
        sudo dnf install -y webkit2gtk4.1-devel librsvg2-devel curl nodejs npm lm_sensors kernel-tools
        ;;
    ubuntu|debian|linuxmint|pop)
        sudo apt update
        sudo apt install -y libwebkit2gtk-4.1-dev librsvg2-dev curl nodejs npm lm-sensors linux-tools-common linux-tools-$(uname -r) 2>/dev/null || true
        ;;
    arch|manjaro|endeavouros)
        sudo pacman -Sy --needed webkit2gtk-4.1 librsvg curl nodejs npm lm_sensors cpupower
        ;;
    opensuse*|suse*)
        sudo zypper install -y webkit2gtk3-devel librsvg-devel curl nodejs npm sensors cpupower
        ;;
    *)
        echo "Unknown distro: $DISTRO — install webkit2gtk, librsvg2, nodejs manually"
        ;;
esac

# Install Rust if not present
if ! command -v cargo &>/dev/null; then
    echo "Installing Rust..."
    curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
    source "$HOME/.cargo/env"
fi

echo ""
echo "=== Checking GPU ==="
if command -v nvidia-smi &>/dev/null; then
    echo "NVIDIA GPU detected:"
    nvidia-smi --query-gpu=name,driver_version --format=csv,noheader
else
    echo "No NVIDIA GPU / driver not installed"
fi

if command -v rocm-smi &>/dev/null; then
    echo "AMD GPU detected (ROCm available)"
fi

echo ""
echo "=== Installing app dependencies ==="
npm install

echo ""
echo "=== All done! Run the app with: ==="
echo "    npm run tauri dev"
