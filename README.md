# iOS 侧载回环 OpenWrt LuCI 插件

[简体中文](#简体中文) · [English](#english)

## 简体中文

**iOS 侧载回环**是为 SideStore 等 iOS/iPadOS 侧载工具提供局域网回环的 OpenWrt LuCI 插件。iPhone 或 iPad 连上 OpenWrt 本机的 Wi-Fi 后，OpenWrt 会把获准设备发往 `10.7.0.1` 的 IPv4 流量送回发起连接的设备。侧载工具通过这个远程端点访问本机服务，因此在这台路由器的指定 LAN 内刷新侧载 App 时，无需设备上的 LocalDevVPN。

### 运行条件

- **OpenWrt 路由器**运行 LuCI 和 `firewall4`（`fw4` / nftables）。安装包还依赖 `nftables-json`、`ucode` 及其 `fs`、`uci`、`ubus` 模块。 [软件包依赖](Makefile)
- **可信 LAN**使用这台 OpenWrt 作为 IPv4 网关。所选逻辑网络须属于名为 `lan` 的防火墙区域，具备活动的 IPv4 接口，且其 IPv4 网段避开 `10.7.0.1`。
- **iPhone 或 iPad**已完成 SideStore 的初始设置，拥有有效的设备配对文件。SideStore 需提供 `Connection Config` 和 `Remote Endpoint` 设置。 [SideStore 安装指南](https://docs.sidestore.io/docs/installation/install.html) · [配对文件说明](https://docs.sidestore.io/docs/advanced/pairing-file)

### 获取与安装

按目标固件实际使用的包管理器选择 Release 中的安装包即可。下表列出本项目的构建信息。 [OpenWrt 25.12 包管理器变更公告](https://lists.openwrt.org/pipermail/openwrt-announce/2026-March/000081.html)

| 安装包 | 包管理器 | OpenWrt SDK | 包架构 |
| --- | --- | --- | --- |
| `.ipk` | `opkg` | `24.10.6` | `all` |
| `.apk` | `apk` | `25.12.6` | `noarch` |

两种产物使用同一个包名 `luci-app-ios-sideload-loopback`。同格式的安装包可在满足依赖的不同 CPU 架构上使用。衍生固件按其包管理器选择格式，并核对上述依赖。 [OpenWrt APK 打包规则](https://github.com/openwrt/openwrt/blob/v25.12.6/include/package-pack.mk#L554-L569)

需要注意的是，本项目上传的 APK 为未签名构建产物。直接安装本地 APK 前，可用 `apk adbsign` 为来源已核验的包签名，并在路由器的 `/etc/apk/keys/` 配置对应的公钥。如果软件包已发布到路由器信任的软件源，可以从该源按包名安装。 [APK 签名工具](https://man.archlinux.org/man/extra/apk-tools/apk-adbsign.8.en) · [APK 信任密钥](https://man.archlinux.org/man/extra/apk-tools/apk-keys.5.en)

### 配置路由器与 SideStore

1. 将 iPhone 或 iPad 接入以这台 OpenWrt 为 IPv4 网关的 Wi-Fi，记下设备当前的局域网 IPv4 地址，例如 `192.168.8.100`。
2. 在目标 OpenWrt 上安装本插件。在 LuCI 打开 **服务 → iOS 侧载回环**，选择设备所在的**可信 LAN**。新安装时回环默认关闭，记得设置完开启并应用配置。
3. 选择**访问模式**。如果只给一台设备使用，可选择**白名单**并填写第一步查到的 IPv4 地址。黑名单模式无需额外操作。勾选**启用回环**，点击**保存并应用**，确认状态显示**回环规则已加载**。
4. 在 iPhone 或 iPad 上，断开并关闭 LocalDevVPN 之类的回环工具，打开 SideStore 的 **Settings → Connection Config**。关闭 **Use Local VPN**，在 **Remote Endpoint** 中将 **Device IP** 填为 `10.7.0.1`，然后点击 **Confirm**。如果界面提供 **RemotePair Port**，可先留空，由 SideStore 自动选择端口。
5. 在 SideStore 的 **My Apps** 里刷新一个已有的 App。回到 LuCI 查看**回送包数**是否增加，再在 SideStore 确认 App 刷新成功并检查到期时间。 [SideStore 刷新操作说明](https://docs.sidestore.io/docs/installation/install.html)

### 访问模式

| 模式 | 启用后哪些设备可使用回环 | 名单为空时 |
| --- | --- | --- |
| **黑名单**（默认模式） | 所选 LAN 内符合条件且未列入名单的设备 | 允许所选 LAN 内所有符合条件的设备 |
| **白名单** | 所选 LAN 内列入名单的设备 | 允许零台设备 |

### 状态与排障

LuCI 每 5 秒读取状态。规则加载后，页面显示总**回送包数**。白名单模式还会逐地址显示**回送包数**，黑名单模式则逐地址显示**排除包数**，即回环规则跳过的报文数量。防火墙重载后，计数可能从零开始。

| 现象 | 检查方法 |
| --- | --- |
| 规则已加载，回送包数没有增加 | 核对设备的 Wi-Fi、IPv4 网关和当前地址。确认访问模式允许该设备、LocalDevVPN 之类的回环工具已断开、SideStore 的目标地址是 `10.7.0.1`。 |
| 防火墙规则与已保存的设置不一致 | 在 LuCI 重新保存并应用。若仍失败，检查所选网络是否属于 `lan`、是否有活动的 IPv4 接口，并在路由器上运行 `fw4 check` 检查当前防火墙配置。 |
| 回送包数增加，SideStore 仍刷新失败 | 查看 SideStore 的具体错误，核对配对文件。如果使用了手动设置的 **RemotePair Port**，核对它与设备当前的配对端口一致。 [SideStore 错误排查](https://docs.sidestore.io/docs/troubleshooting/error-codes) |

另外，可以从路由器的 SSH 会话运行 `ubus call ios-sideload-loopback status` 可以查看已保存的设置、规则状态和包计数。更换 LAN 接口或网段后，重新在 LuCI 保存并应用，以便按当前网络生成规则。

### 工作原理

nftables 在所选 LAN 接口的入站路径上匹配发往 `10.7.0.1/32` 的 IPv4 报文。对于符合访问规则的报文，nftables 将目的地址改为原发送设备的地址，并将源地址设为 `10.7.0.1`。规则在连接跟踪前完成改写，保留传输层端口，并将回送限制在原 LAN 接口。 [回环规则实现](root/usr/libexec/ios-sideload-loopback.uc)

| 报文位置 | 源 IPv4 | 目的 IPv4 |
| --- | --- | --- |
| iPhone 发往 OpenWrt | `192.168.8.100` | `10.7.0.1` |
| OpenWrt 回送到同一台 iPhone | `10.7.0.1` | `192.168.8.100` |

设置保存在 `/etc/config/ios_sideload_loopback`。启用回环后，插件将规则写入 `/etc/nftables.d/95-ios-sideload-loopback.nft`，通过 `fw4 check` 校验后重载防火墙。校验失败时，原运行规则继续生效。重载失败时，插件会尝试恢复原规则。`fw4` 会在启动和重载时读取已生成的规则文件。 [fw4 规则模板](https://github.com/openwrt/firewall4/blob/master/root/usr/share/firewall4/templates/ruleset.uc#L97-L102)

在 LuCI 关闭**启用回环**并保存应用，或卸载插件，均会清理插件生成的防火墙规则。

### 有问题和建议？
本项目由 KylinDemons（`KylinDemons@foxmail.com`）维护， [提交问题请点击这里。](https://github.com/KylinDemons/luci-app-ios-sideload-loopback/issues)

---

## English

**iOS Sideload Loopback** is an OpenWrt LuCI app that provides LAN loopback for iOS/iPadOS sideloading tools such as SideStore. When an iPhone or iPad connects to this OpenWrt router's Wi-Fi, OpenWrt reflects allowed IPv4 traffic addressed to `10.7.0.1` back to the device that sent it. The sideloading tool reaches services on the same device through this remote endpoint, so you do not need LocalDevVPN on the device while refreshing sideloaded apps on the router's selected LAN.

### Requirements

- **OpenWrt router** running LuCI and `firewall4` (`fw4` / nftables). The package also depends on `nftables-json`, `ucode`, and the `fs`, `uci`, and `ubus` modules for ucode. [Package dependencies](Makefile)
- **Trusted LAN** using this OpenWrt router as its IPv4 gateway. The selected logical network must belong to a firewall zone named `lan` and have an active IPv4 interface. Its IPv4 subnet must leave `10.7.0.1` outside its range.
- **iPhone or iPad** with SideStore already set up and a valid device pairing file. SideStore must provide the `Connection Config` and `Remote Endpoint` settings. [SideStore installation guide](https://docs.sidestore.io/docs/installation/install.html) · [Pairing file guide](https://docs.sidestore.io/docs/advanced/pairing-file)

### Get and install the package

Choose the package from Releases that matches your target firmware's package manager. The table below lists this project's build information. [OpenWrt 25.12 package manager announcement](https://lists.openwrt.org/pipermail/openwrt-announce/2026-March/000081.html)

| Package | Package manager | OpenWrt SDK | Package architecture |
| --- | --- | --- | --- |
| `.ipk` | `opkg` | `24.10.6` | `all` |
| `.apk` | `apk` | `25.12.6` | `noarch` |

Both formats use the package name `luci-app-ios-sideload-loopback`. A package of either format works across CPU architectures that meet its dependencies. For derivative firmware, choose the format matching its package manager and check the dependencies listed above. [OpenWrt APK packaging rules](https://github.com/openwrt/openwrt/blob/v25.12.6/include/package-pack.mk#L554-L569)

Note that the APK packages uploaded by this project are unsigned builds. Before installing a local APK directly, you can use `apk adbsign` to sign a package whose origin you have verified and configure the corresponding public key in `/etc/apk/keys/` on the router. If the package is published to a package feed trusted by the router, you can install it from that feed by name. [APK signing tool](https://man.archlinux.org/man/extra/apk-tools/apk-adbsign.8.en) · [Trusted APK keys](https://man.archlinux.org/man/extra/apk-tools/apk-keys.5.en)

### Configure OpenWrt and SideStore

1. Connect the iPhone or iPad to a Wi-Fi network that uses the OpenWrt router as its IPv4 gateway and note the device's current LAN IPv4 address, for example `192.168.8.100`.
2. Install this app on the target OpenWrt router. Open **Services → iOS Sideload Loopback** in LuCI and select the device's network under **Trusted LAN**. Loopback is disabled by default on a fresh install, so remember to enable it and apply the settings after configuration.
3. Choose an **Access mode**. For a single device, select **Whitelist** and enter the IPv4 address from step 1. No extra setup is needed for Blacklist mode. Turn on **Enable loopback** and click **Save & Apply**. Verify that the status reads **Loopback rules loaded**.
4. On the iPhone or iPad, disconnect and turn off loopback tools such as LocalDevVPN, then open **Settings → Connection Config** in SideStore. Turn off **Use Local VPN**, set **Device IP** to `10.7.0.1` under **Remote Endpoint**, and tap **Confirm**. If **RemotePair Port** is available, you can leave it blank to let SideStore choose the port.
5. Refresh an existing app under **My Apps** in SideStore. Check that **Reflected packets** increases in LuCI, then confirm the refresh succeeded and check the app's expiration in SideStore. [SideStore refresh instructions](https://docs.sidestore.io/docs/installation/install.html)

### Access modes

| Mode | Who can use loopback once enabled | Empty list |
| --- | --- | --- |
| **Blacklist** (default mode) | Eligible devices on the selected LAN except those on the list | Allows all eligible devices on the selected LAN |
| **Whitelist** | Listed devices on the selected LAN | Allows zero devices |

### Status and troubleshooting

LuCI checks the status every five seconds. Once the rules are loaded, the page shows the total **Reflected packets** count. Whitelist mode also shows **Reflected packets** per listed address. Blacklist mode shows **Excluded packets** per listed address, counting the packets the loopback rules skip. Counters can start at zero after a firewall reload.

| Symptom | What to check |
| --- | --- |
| Rules are loaded and the reflected packet count stays the same | Check the device's Wi-Fi, IPv4 gateway, and current address. Confirm the access mode allows that device, loopback tools such as LocalDevVPN are disconnected, and SideStore is targeting `10.7.0.1`. |
| The active firewall rules differ from the saved settings | Save and apply again in LuCI. If it still fails, check that the selected network belongs to `lan` and has an active IPv4 interface. Run `fw4 check` on the router to validate its current firewall configuration. |
| The reflected packet count increases and SideStore still fails to refresh | Check the error in SideStore and verify the pairing file. If you set **RemotePair Port** manually, confirm it matches the device's current pairing port. [SideStore error guide](https://docs.sidestore.io/docs/troubleshooting/error-codes) |

Additionally, you can run `ubus call ios-sideload-loopback status` in an SSH session on the router to inspect the saved settings, rule status, and packet counters. After changing the LAN interface or subnet, save and apply again in LuCI to regenerate the rules for the current network.

### How it works

nftables matches incoming IPv4 packets addressed to `10.7.0.1/32` on the selected LAN interface. For packets that pass the access rules, nftables sets the destination to the original sender's address and the source to `10.7.0.1`. The rules rewrite addresses before connection tracking, preserve transport ports, and restrict reflected traffic to the original LAN interface. [Loopback rule implementation](root/usr/libexec/ios-sideload-loopback.uc)

| Packet location | Source IPv4 | Destination IPv4 |
| --- | --- | --- |
| iPhone sends a packet to OpenWrt | `192.168.8.100` | `10.7.0.1` |
| OpenWrt reflects it to the same iPhone | `10.7.0.1` | `192.168.8.100` |

The app stores settings in `/etc/config/ios_sideload_loopback`. When you enable loopback, the app writes the rules to `/etc/nftables.d/95-ios-sideload-loopback.nft` and runs `fw4 check` before reloading the firewall. If validation fails, the active rules stay in place. If a reload fails, the app attempts to restore the previous rules. `fw4` reads the generated rules at startup and on reload. [fw4 ruleset template](https://github.com/openwrt/firewall4/blob/master/root/usr/share/firewall4/templates/ruleset.uc#L97-L102)

Turn off **Enable loopback** and save and apply, or uninstall the package, to remove the firewall rules managed by the app.

### Questions or suggestions?

This project is maintained by KylinDemons (`KylinDemons@foxmail.com`). [Click here to report an issue.](https://github.com/KylinDemons/luci-app-ios-sideload-loopback/issues)
