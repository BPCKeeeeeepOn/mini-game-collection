# 撸串儿啦 · 微信小程序

微信开发者工具导入本目录，入口为 `pages/stall/index`。当前 `runtime.js` 已含 T1 修复。开发者工具模拟器复测仍待完成，详见 [排查记录](.codeflow/plan.md)。

## 本地验证

在本目录执行，依赖上层工程的 Node.js 20、node_modules、源码和测试资源。测试使用内存存档，不读写玩家数据。

```sh
node --test .codeflow/t1/regression.test.cjs .codeflow/t1/page.test.cjs
sh .codeflow/t1/verify.sh
```

第一条直接验证当前小程序包及页面生命周期。两次“无法加载 home.jpg”为资源故障注入的预期日志。第二条在临时副本使用 [源码补丁](.codeflow/t1/source.patch)，执行原工程构建与全量测试，逐字节核对当前包并运行 14 条专项回归。可在 [T1](.codeflow/t1/) 查阅日志。

## 构建注意事项

上层共享源码未同步，直接在上层执行原构建命令会覆盖这里的修复。需要重新生成本目录的运行包时执行 `sh .codeflow/t1/verify.sh --build`，它只回写当前的 `runtime.js`。补丁相对上层工程根目录，涉及 src 下的 save.js、controller.js、interface.js 和 native.js。上层合入后可恢复原构建方式。
