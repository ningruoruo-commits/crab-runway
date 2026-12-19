# 小螃蟹跑道 · Crab Runway

装到你已经在用的聊天输入框上：小螃蟹在线上跑，AI 一次调用同时换动作和头顶短句。没有独立网页、没有后台依赖，也不用自己画动作。

[![小螃蟹动图库：42 个动作完整一览](./docs/crab-catalog-42.png)](./docs/actions.md)

[逐个看 42 个动图](./docs/actions.md)

<details>
<summary>展开看小螃蟹在输入框上慢慢跑</summary>

![跑一圈、扫扫地、跳个舞和边跑边哭的慢速示范](./docs/crab-runway-preview-gentle.gif)

</details>

## 安装

下载 [crab-runway-1.2.1.tgz](./crab-runway-1.2.1.tgz?raw=true)，在自己的前端项目里运行：

```sh
npm install ./crab-runway-1.2.1.tgz
```

已有输入框不用替换。请选输入框的**外层容器**，不要把组件挂到 textarea 自身；这个容器需允许内容向上溢出（例如 `overflow:visible`）。如果容器是默认的 `position: static`，挂载时会给它设为 `position: relative` 以定位跑道。已有定位样式不变。想完全掌控定位，可以自行设置容器的 CSS 后再挂载。

```js
import { mountCrabRunway } from 'crab-runway';

const pet = mountCrabRunway(document.querySelector('#composer'));
pet.setState({ action: 'sweep', status: '在扫地' });
```

没有构建工具也可以用：将解包后的 `index.js` 和 `assets/` 一起放到站内目录，从该目录的 `index.js` 导入。无需 CDN。

## 让 AI 换动作

下面两份工具定义可直接引用：

- OpenAI 风格：[`tool-schema.json`](./tool-schema.json)，参数字段叫 `parameters`；按所用 API 加上需要的函数外层。
- Claude：[`tool-schema.claude.json`](./tool-schema.claude.json)，参数字段叫 `input_schema`。

模型调用 `set_pet_state` 后，从你的后端把工具参数传到**对应会话**的前端，再调用 `pet.setState(args)`。工具调用不是聊天消息。组件不读取聊天、不请求模型，也不在浏览器存密钥。

内置 42 个动作：散步、跑步、围观、睡觉、跳舞、扫地、搬东西、父子、追猫、蓝滑板、生气跑掉、杂耍、边跑边哭，以及想你、委屈、得意等新增动作。完整动作编号见 `tool-schema.json`。状态最多十个可见字符，默认父子动作沿线跑；浏览器启用减少动态效果时显示静帧。

如果你的聊天页有短时回复动作，使用 `pet.update({ action: null, cue: 'cry', cueAt: Date.now(), status: '边跑边哭' })`。切换聊天时，为每个输入框重新挂载或显式更新状态；移除组件会清理定时器。

代码和随包跑道素材使用 MIT；第三方顶栏动画没有包含在本项目中。

## 加自己画的动图

页面开发者加一次入口，使用的人以后不用改代码：

```js
import { addCrabActionPicker } from 'crab-runway';
addCrabActionPicker(pet, document.querySelector('#pet-settings'));
```

打开「专属动图」选文件，马上就会出现在输入框上。名字可不填，默认使用文件名。支持透明 GIF、WebP、PNG/APNG；单张不超过 1 MB，边长不超过 1024 像素。图片存在当前浏览器，不上传、不自动同步其他设备。

如果想让整个网站或 AI 都能用同一个动作，把图片放进你的网站，再固定一个动作编号：

```js
pet.registerAction('cloud-wave', {
  src: '/pets/cloud-wave.webp',
  still: '/pets/cloud-wave.png',
  label: '云朵打招呼'
});
pet.setState({ action: 'cloud-wave', status: '打招呼' });
```

需要工具触发时，把 `cloud-wave` 也加到聊天后端的工具枚举。浏览器本地上传不会偷偷改你的后端工具定义。若站点限制图片来源，需允许本地上传产生的 `data:` 图片；站点可只使用同源的共享动作而不启用上传。没有提供静帧的自制动作，在系统打开减少动态效果时不播放。

## 动图库放在哪里都可以

动图库不是输入框的子组件，设置页、侧栏和聊天旁都能放。默认折叠成「动图库」入口，展开后看 42 个内置动作；传入同一只 `pet`，用户添加或移除的动图也会马上更新。浏览图库不会改变输入框上的动作。

```js
import { mountCrabGallery } from 'crab-runway';
const gallery = mountCrabGallery(document.querySelector('#pet-gallery'), { pet });
// 组件卸载时调用 gallery.destroy()。
```

只看内置动作时省略 `pet`。要看服务器上的团队动作，把页面接到你自己的、已鉴权的素材接口：

```js
mountCrabGallery(document.querySelector('#pet-gallery'), {
  pet,
  loadActions: async ({ signal }) => {
    const res = await fetch('/api/pet-actions', { signal, cache: 'no-store' });
    if (!res.ok) throw new Error('图库暂时不可用');
    return res.json();
  }
});
```

接口每次返回完整列表，例如 `[{ "id":"wave", "label":"打招呼", "src":"/pet-art/wave.webp" }]`。展开时读取，打开期间每 8 秒更新；移走文件后下一份清单里就不再显示。Node 后端可选用 `import { readCrabActionDirectory } from 'crab-runway/node'`，调用 `await readCrabActionDirectory('/your/pet-art', { assetBase: '/pet-art/' })` 来列出指定目录。你的应用负责接口和图片文件的登录保护，不要把聊天存储目录当作素材目录。

目录助手保留原文件名和 URL，自动把动作编号转成可注册的格式（例如 `Cloud_Wave.gif` → `cloud-wave`）。如果两个文件转成了同一个编号，已用标准编号命名的文件优先，并会提示重名。要让输入框或 AI 使用共享动作，请用清单返回的编号和素材调用 `pet.registerAction(id, {src, label})`，并按需加入工具枚举；只展示图库不需要注册。

## 动作表

| ID | 动作 | 使用情景 |
|---|---|---|
| `love` | 冒爱心 | 喜欢得不行、被甜到 |
| `miss` | 想你 | 对方不在、心里惦记 |
| `hug` | 求抱抱 | 想贴贴、撒娇讨抱 |
| `shy` | 害羞 | 被夸、被撩到脸红 |
| `excited` | 激动 | 好消息、太期待了 |
| `laugh` | 笑翻 | 被逗得直不起腰 |
| `proud` | 得意 | 干成了事、等着被夸 |
| `dance` | 蹦迪 | 单纯高兴 |
| `comfort` | 心疼 | 对方难过、不舒服，想哄 |
| `wronged` | 委屈 | 被冤枉、被冷落 |
| `gloomy` | 低落 | 提不起劲、心里闷 |
| `cry` | 边跑边哭 | 难过得绷不住，或夸张假哭 |
| `jealous` | 吃醋 | 对方夸别人了 |
| `sulk` | 生闷气 | 不高兴但等着被哄 |
| `angry-run` | 生气跑掉 | 气炸了、替对方打抱不平 |
| `guilty` | 心虚 | 做错事、被抓包 |
| `puzzled` | 懵 | 没听懂、脑子转不过来 |
| `startled` | 吓一跳 | 意外、被吓到 |
| `wave` | 打招呼 | 刚见面、说再见 |
| `watch` | 抬头看 | 认真听对方说 |
| `type` | 打字 | 在写东西、干活 |
| `read` | 看书 | 在查、在读 |
| `tea` | 喝茶 | 闲着、歇会儿 |
| `sleep` | 睡觉 | 困了、道晚安 |
| `walk` | 走路 | 平平常常聊天 |
| `run` | 快跑 | 赶着去办 |
| `sweep` | 扫地 | 收拾整理 |
| `carry` | 搬箱子 | 送东西、搬东西 |
| `juggle` | 杂耍 | 耍宝逗对方 |
| `hop` | 蹦蹦跳跳 | 心情轻快 |
| `cartwheel` | 翻跟头 | 开心到出格 |
| `skate` | 滑板 | 耍帅 |
| `scooter` | 骑小电驴 | 出门、在路上 |
| `cart` | 推购物车 | 买东西 |
| `umbrella` | 打伞 | 聊到下雨 |
| `snowball` | 滚雪球 | 下雪、天冷 |
| `balloon` | 气球飘 | 轻飘飘、做梦 |
| `paperplane` | 坐纸飞机 | 送信、传话 |
| `butterfly` | 追蝴蝶 | 贪玩、走神 |
| `chase` | 追猫 | 找东西、追着跑 |
| `chick` | 带小鸡 | 带着小家伙 |
| `dad-kid` | 牵小螃蟹 | 陪小朋友 |
