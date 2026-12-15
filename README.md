# Chase the Thrill · Games

A collection of lightweight, standalone HTML5 mini games. **No installation required, just play!**

一个个人开源游戏实验室：所有游戏都是**单文件原生 HTML + CSS + JavaScript**，无构建、无后端、无第三方依赖。图形用 Canvas 绘制，音效用 Web Audio 实时合成，整个仓库不到 250 KB。

🎮 **在线试玩（GitHub Pages）**：<https://ChaseTheThrill.github.io/html-mini-games/>

## 游戏列表

| 游戏 | 英文名 | 类型 | 在线玩 |
| --- | --- | --- | --- |
| 大炮打飞机 | Cannon vs Plane | 射击对战 | [▶ Play](https://ChaseTheThrill.github.io/html-mini-games/games/cannon-vs-plane.html) |
| 飞机打坦克 | Plane vs Tank | 射击对战 | [▶ Play](https://ChaseTheThrill.github.io/html-mini-games/games/plane-vs-tank.html) |
| 机器人打怪兽 | Robot vs Monster | 射击对战 | [▶ Play](https://ChaseTheThrill.github.io/html-mini-games/games/robot-vs-monster.html) |
| 航母大战驱逐舰 | Carrier Battle | 射击对战 | [▶ Play](https://ChaseTheThrill.github.io/html-mini-games/games/carrier-battle.html) |
| 火箭打外星人 | Rocket vs Aliens | 射击对战 | [▶ Play](https://ChaseTheThrill.github.io/html-mini-games/games/rocket-vs-aliens.html) |
| 小火箭上月球 | Rocket to the Moon | 探索冒险 | [▶ Play](https://ChaseTheThrill.github.io/html-mini-games/games/rocket-to-moon.html) |
| 数字魔法果园 | Number Magic Orchard | 益智启蒙 | [▶ Play](https://ChaseTheThrill.github.io/html-mini-games/games/number-orchard.html) |
| 数字坦克大作战 | Digits Tank Battle | 益智启蒙 | [▶ Play](https://ChaseTheThrill.github.io/html-mini-games/games/digits-tank-battle.html) |
| 点点烟花秀 | Tap Fireworks Show | 休闲治愈 | [▶ Play](https://ChaseTheThrill.github.io/html-mini-games/games/fireworks-show.html) |

所有游戏均为「点哪里都有反应」的轻交互设计，手机与电脑浏览器都能直接玩。

## 目录结构

```
html-mini-games/
├── index.html          # 游戏合集首页（门户）
├── games/              # 所有小游戏，每款一个独立 HTML 文件
│   ├── cannon-vs-plane.html
│   ├── carrier-battle.html
│   ├── digits-tank-battle.html
│   ├── fireworks-show.html
│   ├── number-orchard.html
│   ├── plane-vs-tank.html
│   ├── robot-vs-monster.html
│   ├── rocket-to-moon.html
│   └── rocket-vs-aliens.html
├── assets/             # 预留：游戏封面、截图等静态资源
├── README.md
├── LICENSE             # MIT
└── .gitignore
```

## 新增一款游戏

1. 把新的 HTML 文件放进 `games/` 目录（建议使用英文小写连字符命名，URL 更友好）。
2. 在 `index.html` 的 `<section class="grid">` 里复制一张卡片，修改封面 emoji（`cover cN` 渐变色可复用现有的 `c1`~`c9`，不够就在 `<style>` 里加一个）、标题、英文名、描述、`data-c` 分类（`shoot` / `explore` / `learn` / `relax`）和两处链接；顺带把首页顶部的「N 款游戏」数量改对。
3. 在上面的「游戏列表」表格补一行，并更新「目录结构」树。
4. 提交并推送：

```bash
git add .
git commit -m "feat: add <game-name>"
git push origin main
```

推送到 `main` 分支后，GitHub Pages 会自动重新部署。

## 本地预览

无需任何服务器，直接双击 `index.html` 即可。若希望路径行为与线上完全一致：

```bash
# 任选其一
python -m http.server 8000
npx serve .
```

然后打开 <http://localhost:8000>。

## 部署方式

仓库 `Settings → Pages → Build and deployment`：Source 选择 **Deploy from a branch**，Branch 选择 `main` / `/ (root)`。

## License

[MIT](LICENSE) © 2026 Chase the Thrill — 可自由使用、修改、分发及商用，保留版权声明即可。
