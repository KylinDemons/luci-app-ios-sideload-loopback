#!/bin/bash
set -euo pipefail

# Run from an OpenWrt SDK with this repository mounted at /source.
package=luci-app-ios-sideload-loopback
output_directory=$1
package_directory=package/$package

[ ! -f setup.sh ] || bash setup.sh

sed \
	-e 's,https://git.openwrt.org/feed/,https://github.com/openwrt/,' \
	-e 's,https://git.openwrt.org/project/,https://github.com/openwrt/,' \
	-e 's,https://git.openwrt.org/openwrt/,https://github.com/openwrt/,' \
	feeds.conf.default > feeds.conf
./scripts/feeds update base packages luci
./scripts/feeds install luci-base

mkdir -p "$package_directory"
cp -R /source/Makefile /source/htdocs /source/root /source/po "$package_directory/"
printf '\nCONFIG_PACKAGE_%s=m\n' "$package" >> .config
make defconfig
make -j2 "package/$package/compile" V=s

mapfile -t packages < <(find bin -type f \( -name "$package"_*.ipk -o -name "$package"-*.apk \))
if [ "${#packages[@]}" -ne 1 ]; then
	printf 'Expected one %s package, found %s\n' "$package" "${#packages[@]}" >&2
	exit 1
fi
cp -- "${packages[0]}" "$output_directory/"
