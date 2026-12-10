#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PROJECT_DIR="$ROOT_DIR/nexora-os"
BUILDROOT_VERSION="2026.11"
CACHE_DIR="$ROOT_DIR/.cache/buildroot"
SOURCE_DIR="$CACHE_DIR/buildroot-$BUILDROOT_VERSION"
ARCHIVE="$CACHE_DIR/buildroot-$BUILDROOT_VERSION.tar.xz"
OUTPUT_DIR="$PROJECT_DIR/output"
OVERLAY_DIR="$PROJECT_DIR/board/nexora/rootfs-overlay"

mkdir -p "$CACHE_DIR"

if [[ ! -d "$SOURCE_DIR" ]]; then
  if [[ ! -f "$ARCHIVE" ]]; then
    curl --fail --location --retry 3 \
      "https://buildroot.org/downloads/buildroot-$BUILDROOT_VERSION.tar.xz" \
      --output "$ARCHIVE"
  fi
  tar -xJf "$ARCHIVE" -C "$CACHE_DIR"
fi

chmod +x "$OVERLAY_DIR/etc/init.d/S99nexora-banner"

make -C "$SOURCE_DIR" O="$OUTPUT_DIR" qemu_x86_64_defconfig

# Inject only the project-owned root filesystem overlay into the upstream
# reference configuration, keeping the base QEMU profile intact.
sed -i '/^BR2_ROOTFS_OVERLAY=/d' "$OUTPUT_DIR/.config"
printf 'BR2_ROOTFS_OVERLAY="%s"\n' "$OVERLAY_DIR" >> "$OUTPUT_DIR/.config"

make -C "$SOURCE_DIR" O="$OUTPUT_DIR" olddefconfig
make -C "$SOURCE_DIR" O="$OUTPUT_DIR" -j"${JOBS:-2}"

test -s "$OUTPUT_DIR/images/bzImage"
test -s "$OUTPUT_DIR/images/rootfs.ext2"
sha256sum "$OUTPUT_DIR/images/bzImage" "$OUTPUT_DIR/images/rootfs.ext2" \
  | tee "$OUTPUT_DIR/images/SHA256SUMS"

echo "NEXORA OS QEMU images created in $OUTPUT_DIR/images"
