# Orbit for Windows

Orbit 是一个独立开发的 Codex 桌面版安装与更新工具，与 OpenAI 和 Microsoft 无隶属关系。这个版本使用纯文字界面。仓库不分发 Codex 本体。

## 使用

Windows x64 需要 .NET Framework、Edge WebView2、Windows PowerShell 5.1 和支持延迟注册的 AppX 模块。运行 Orbit.exe 会查询官方版本。未安装时点击下载安装，已安装时可以手动更新，也可以勾选每日自动更新。

开启后请保持 EXE 位置不变。当前用户登录时，Orbit-Codex-Daily.lnk 启动后台检查。每天本地时间中午 12 点检查，错过后补查，失败约一小时后重试。仅自动更新已安装的 Codex。下载可能消耗数百 MB 流量。使用中的应用可能需要完全退出再打开。其他版本 Orbit 若已管理该启动项，请先在原版本关闭自动更新。

关闭自动更新会移除启动项。卸载时关闭该选项，等待后台进程退出后删除 EXE。此操作不影响 Codex 自带的更新机制。

## 网络与本地数据

直接向 persistent.oaistatic.com 查询和下载官方 x64 MSIX。核对签名有效性、应用身份、发布者、架构和版本后交由 Windows 安装。系统代理和证书校验可能产生额外网络请求。没有 Orbit 账号、私有更新服务器或使用统计。后台检查结果写入 %LOCALAPPDATA%\Orbit\last-auto.json。Orbit 本身不会自更新。

## 构建

在 Windows x64 上使用 Node.js 24 和 PowerShell 7。构建脚本从 NuGet 获取固定版本 Microsoft WebView2 SDK，校验 SHA256 后在本地编译。第三方 SDK 的许可与声明嵌入生成文件。

    node pack.mjs
    ./desktop/build.ps1 -Html Orbit.html -Out Orbit.exe

GitHub Actions 生成 Orbit.exe 和 SHA256SUMS，仅保存为构建产物。发布前请在干净系统上测试首次安装、已有版本升级及退出后台检查。

## Code signing policy

目前未签名。已于 2026-12-29 向 SignPath Foundation 申请免费开源代码签名，审核中；获批后，发布产物将使用 SignPath Foundation 的证书签名。SHA256SUMS 仅用于核对文件完整性。维护者应从已审核的提交构建并核对产物后再发布。

团队角色：作者（Authors）、审核者（Reviewers）、批准者（Approvers）均为维护者本人（GitHub：1641203137a-ops）。

隐私：Orbit 不收集、不上传任何用户数据，没有账号、统计或遥测；仅按用户操作向 persistent.oaistatic.com 查询和下载官方版本，后台检查结果只写入本机 %LOCALAPPDATA%\Orbit\last-auto.json。

## 许可

仓库代码采用 MIT 许可。第三方依赖和下载的应用遵循各自的许可。
