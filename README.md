# Orbit 2.3 · Windows x64

面向 Windows 10 2004 及以上 x64 的便携助手。打开时检查本机安装状态，并按下方规则查询 Orbit 更新。桌面版指内含 Codex 的 ChatGPT 应用，不安装 Codex CLI。已有客户端通过自身更新机制获取新版，受网络和设备策略影响。Orbit 不创建启动项。若曾用旧版开启每日检查，请先在旧版关闭。其他应用提供网页或官方下载入口。

将官方 ChatGPT-x64.msix 与 Orbit.exe 放在同一文件夹。未安装时点首页大按钮。已安装时在「安装与更新」中选择本地包或从官方源更新。Orbit 使用当前用户的 Add-AppxPackage，核验签名、应用身份、架构和版本，拒绝降级。Windows 许可、信任链或设备策略可能阻止安装。登录、联网功能和自动更新仍需相关服务可用。管理员整机部署另见 https://learn.chatgpt.com/docs/enterprise/windows-deployment 。

## 本机构建

在 Windows x64 安装 Node.js，使用 PowerShell 在项目根目录运行

    node pack.mjs
    ./desktop/build.ps1 -Html Orbit.html -Out Orbit.exe

首次构建会从 NuGet 下载指定版本 WebView2 SDK 并验证压缩包。使用 .NET Framework 编译器。完整界面需要 WebView2 Runtime，缺失可使用 Orbit.exe --basic 简易安装。--local 只读本机，--check 查询官方源，--verify 只验证同目录 MSIX。结果写至 %LOCALAPPDATA%/Orbit/last-模式名.json。

## 隐私与签名

没有自建后端。桌面版安装、下载和体检按操作连接相应厂商、公告服务及官方安装源，Orbit 默认自动查询 GitHub API 并从 GitHub Releases 下载更新。公网 IP 检测由用户单独触发并访问 api64.ipify.org。网站能看到连接地址。续费日期保存在本机。体检报告由用户自行复制分享。付款在第三方官方页面完成，Orbit 不代收款。服务地区以厂商说明为准。

## Code signing policy

Windows Authenticode 目前未签名。已于 2026-12-29 向 SignPath Foundation 申请免费开源代码签名，审核中；获批后，发布产物将使用 SignPath Foundation 的证书签名。SHA256SUMS 仅用于核对文件完整性。维护者应从已审核的提交构建并核对产物后再发布。

团队角色：作者（Authors）、审核者（Reviewers）、批准者（Approvers）均为维护者本人（GitHub：1641203137a-ops）。

## 维护与发布

- 新手必看的四类问答在 knowledge/basics.json，排错问答在 knowledge/issues.json，手机卡、发卡网与网络优化在 knowledge/cards.json。两次网络对比仅临时保存在当前窗口，网站耗时为首字节时间。无外链时来源填 none。字段依次为分类、问题、正文、搜索词、提示、官方来源代号和可选的站内动作。官方链接和静态二维码在 app/help-links.json，桌面端只允许打开 desktop/Manager.cs 登记的链接。
- 在 knowledge/faq.json 编辑常见问题，在 terms.json 修改基础术语，在 slang.json 修改分组黑话。沿用相邻条目的格式，只填写纯文本。
- 每次执行 node pack.mjs 都会检查数据并内嵌到程序。当前版本需重新构建发布后用户才能收到知识库变更，断网也能阅读。
- 修改版本时同步检查 desktop/Orbit.cs、desktop/app.manifest 和界面版本。推送后从 Actions 下载对应提交的 Orbit.exe 和 SHA256SUMS。在干净系统测试首次安装、同版本跳过、本地安装及升级。

## Orbit 自动更新

2.0 及之前版本需手动换成 2.3 一次。打开「更多应用」可关闭自动检查或手动检查并下载。设置按 Windows 用户共享。成功查询后 24 小时内跳过自动查询，失败可在下次启动重试。没有后台常驻进程。断网时继续用当前版本。

更新只接受 1641203137a-ops/orbit-for-windows 最新正式 Release 中的 Orbit.exe 和 Orbit.exe.sig。校验 RSA-SHA256 更新签名、程序集名称及版本。签名绑定版本和文件摘要。缓存位于 %LOCALAPPDATA%\Orbit\updates-v1。启动器在每次启动前重新验签，优先运行较新版本。关闭检查不会删除或降级已下载的版本。保留原始 EXE 和同目录离线包。启动未确认的新版在 60 秒后再次启动时会跳过，优先使用上一个可验证的版本。关闭 Orbit 后可将 updates-v1 目录改名以重置缓存和偏好。

## 发布维护者操作

1. 在 desktop/Orbit.cs 和 desktop/app.manifest 设置四段版本号，例如 2.3.1.0。同步更新界面版本。按上面的构建流程生成公开版 Orbit.exe。私有素材不进入公开构建。
2. 从已审核的构建取得最终 EXE。若使用 SignPath，先完成 Windows 签名，再在原维护者的 Windows 账户下对最终文件执行以下命令。

       ./Sign-Release.ps1 -File ./Orbit.exe

3. 在 GitHub Releases 选择对应提交，标签用 v2.3.1，上传三个单独的文件 Orbit.exe、Orbit.exe.sig、SHA256SUMS。检查无误后设为最新正式版。仅上传 ZIP、仅推送源码或发布预览版不会触发更新。
4. 用上一版在「更多应用」手动检查并下载，关闭后重新打开确认版本。若发现问题，发布更高版本的修复包。客户端拒绝降级。

更新公钥随程序分发。维护者的更新签名私钥存放在 %LOCALAPPDATA%\OrbitPublisher\release.dpapi，受当前 Windows 用户 DPAPI 保护。不得提交、上传或发送。重装系统或迁移账户前需单独安排受保护的密钥迁移，单拷这份文件不足以保证能恢复。丢失密钥后旧程序无法自动信任新密钥，需手动更换启动器。更新签名与 Windows Authenticode 分开。

代码按 MIT 许可发布。公开仓库不包含私人插画、品牌图标和第三方安装包。
