include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-ios-sideload-loopback
PKG_VERSION:=0.1.1
PKG_RELEASE:=1
PKG_MAINTAINER:=KylinDemons <KylinDemons@foxmail.com>
PKG_BUILD_DEPENDS:=luci-base/host

include $(INCLUDE_DIR)/package.mk

define Package/$(PKG_NAME)
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=3. Applications
  TITLE:=iOS Sideload Loopback
  URL:=https://github.com/KylinDemons/luci-app-ios-sideload-loopback
  DEPENDS:=+luci-base +firewall4 +nftables-json +ucode +ucode-mod-fs +ucode-mod-uci +ucode-mod-ubus
  PKGARCH:=all
endef

define Package/$(PKG_NAME)/description
  Reflect traffic addressed to 10.7.0.1 back to iOS devices on a trusted
  LAN for SideStore, with an IPv4 blacklist or whitelist.
endef

define Package/$(PKG_NAME)/conffiles
/etc/config/ios_sideload_loopback
endef

define Build/Prepare
	$(INSTALL_DIR) $(PKG_BUILD_DIR)
endef

define Build/Compile
	$(STAGING_DIR_HOSTPKG)/bin/po2lmo \
		$(CURDIR)/po/zh_Hans/ios-sideload-loopback.po \
		$(PKG_BUILD_DIR)/ios-sideload-loopback.zh-cn.lmo
endef

define Package/$(PKG_NAME)/install
	$(CP) ./root/. $(1)/
	$(INSTALL_DIR) $(1)/www $(1)/usr/lib/lua/luci/i18n
	$(CP) ./htdocs/. $(1)/www/
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/ios-sideload-loopback.zh-cn.lmo $(1)/usr/lib/lua/luci/i18n/
	chmod 0755 $(1)/usr/libexec/rpcd/ios-sideload-loopback $(1)/etc/uci-defaults/90-ios-sideload-loopback
endef

define Package/$(PKG_NAME)/postinst
#!/bin/sh
[ -n "$$IPKG_INSTROOT" ] && exit 0
rm -f /tmp/luci-indexcache /tmp/luci-indexcache.*
killall -HUP rpcd 2>/dev/null || true
endef

define Package/$(PKG_NAME)/prerm
#!/bin/sh
[ -n "$$IPKG_INSTROOT" ] && exit 0
if [ "$$1" = upgrade ] || [ "$$2" = upgrade ]; then
	exit 0
fi
/usr/libexec/rpcd/ios-sideload-loopback remove
endef

$(eval $(call BuildPackage,$(PKG_NAME)))
