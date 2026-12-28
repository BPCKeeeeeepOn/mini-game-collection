# 六款小游戏合集

《撸串儿啦》和《五味游乐场》的五款独立游戏。每款 30 关，共 180 关，支持 H5、微信小程序和微信小游戏。

| ![撸串儿啦](撸串儿啦/art/撸串儿啦-144.jpg) | ![猫咪借个道](五味游乐场/assets/cat/icon.jpg) | ![海底弹弹团](五味游乐场/assets/sea/icon.jpg) | ![果冻碰碰杯](五味游乐场/assets/jelly/icon.jpg) | ![萤火灯会](五味游乐场/assets/lamp/icon.jpg) | ![云朵邮差](五味游乐场/assets/sky/icon.jpg) |
|:---:|:---:|:---:|:---:|:---:|:---:|
| 撸串儿啦 | 猫咪借个道 | 海底弹弹团 | 果冻碰碰杯 | 萤火灯会 | 云朵邮差 |

## 开始玩

下载或克隆后，直接用浏览器打开根目录的 [index.html](index.html)，点封面选游戏。返回合集可使用浏览器的后退键。六个单独的网页也可以各自复制到其他设备使用。GitHub 的文件页用于查看和下载源码。

```sh
git clone https://github.com/BPCKeeeeeepOn/mini-game-collection.git
cd mini-game-collection
npm start
```

本地服务使用 Node.js 内置模块，无需先装依赖。打开 [本机游戏合集](http://127.0.0.1:65435/)。存档保存在当前浏览器或微信应用中，切换设备、端口或运行环境不会自动同步。

## 项目入口

| 作品 | 玩法 | H5 文件 | 微信小程序 | 微信小游戏 |
| --- | --- | --- | --- | --- |
| 撸串儿啦 | 点选食材，搭配烤串，清空餐盘 | [闯关](撸串儿啦/preview/index.html) · [练习](撸串儿啦/preview/review.html) | [导入目录](撸串儿啦/project/miniprogram/) | [导入目录](撸串儿啦/project/minigame/) |
| 猫咪借个道 | 移动睡猫，解开出口 | [网页](五味游乐场/site/cat.html) | [导入目录](五味游乐场/project/cat/miniprogram/) | [导入目录](五味游乐场/project/cat/minigame/) |
| 海底弹弹团 | 瞄准反弹，连击清场 | [网页](五味游乐场/site/sea.html) | [导入目录](五味游乐场/project/sea/miniprogram/) | [导入目录](五味游乐场/project/sea/minigame/) |
| 果冻碰碰杯 | 物理合成，完成果味配方 | [网页](五味游乐场/site/jelly.html) | [导入目录](五味游乐场/project/jelly/miniprogram/) | [导入目录](五味游乐场/project/jelly/minigame/) |
| 萤火灯会 | 转动灯砖，接通灯路 | [网页](五味游乐场/site/lamp.html) | [导入目录](五味游乐场/project/lamp/miniprogram/) | [导入目录](五味游乐场/project/lamp/minigame/) |
| 云朵邮差 | 控制飞行高度，穿越云隙送信 | [网页](五味游乐场/site/sky.html) | [导入目录](五味游乐场/project/sky/miniprogram/) | [导入目录](五味游乐场/project/sky/minigame/) |

微信开发者工具中选择对应的项目类型，导入上表所列的子目录。仓库使用 `touristappid` 作为占位标识。调试或发布时按需要填写自己的 AppID。不要提交真实账号、广告位、密钥和 `project.private.config.json`。

## 开发和验证

两个项目分别维护源码、运行资源、锁文件和测试。建议使用 Node.js 20。以下命令在仓库根目录执行。

```sh
npm run setup
npm run verify
```

单独开发时也可以进入相应项目目录，执行 `npm ci` 和 `npm run verify`。关卡、素材、重建方式及测试范围详见各自说明。

- [撸串儿啦](撸串儿啦/README.md) · [关卡手册](撸串儿啦/docs/关卡手册.md) · [画面速览](撸串儿啦/docs/screens/all.png)
- [五味游乐场](五味游乐场/README.md) · [五款实玩合集](五味游乐场/release/五味游乐场-实玩合集.mp4) · [五款单文件离线版](五味游乐场/release/五味游乐场.html)
- 合集版本合入了《撸串儿啦》小程序原有的存档保护、设置页导航和加载状态修复，保留 [17 项专项回归](撸串儿啦/tests/miniapp/)。工程没有接入新的线上服务。
