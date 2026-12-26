# NGSL 高频英语背词工具 (NGSL-Spoken 721 & NGSL 2801)

一个轻量、纯静态、开箱即用的高频英语背词网页工具，完整收录两套语言学权威开源词表，并为每个单词配套音标、中英释义与**真实语料双语例句**。

## 收录词表

| 词表 | 词数 | 覆盖率 | 适用场景 |
| --- | --- | --- | --- |
| **NGSL-Spoken (v1.2)** | 721 词 | 覆盖日常无剧本口语约 **90%** | 口语、听力快速突破 |
| **NGSL Core (v1.01)** | 2801 词 | 覆盖通用英文文本约 **92%** | 日常阅读、写作核心基础 |

## 主要功能

- **刷词列表模式**：还原极简深色自测体验，默认隐藏中文释义（「点击显示」），点开单行即可查看详细释义与带高亮的真实中英双语例句。
- **闪卡记忆模式**：支持键盘快捷键（`Space` 翻面、`1` 加入生词本、`3` 标记已掌握、`R` 朗读单词、`E` 朗读例句）、随机打乱与“只背未掌握”过滤。
- **例句填空测验**：直接从真实双语例句中挖空测验，答错自动加入生词本，在语境中巩固记忆。
- **美音 / 英音朗读**：基于浏览器 Web Speech API，点击喇叭即可朗读单词或完整例句。
- **本地进度持久化**：自动在浏览器 `localStorage` 中保存「已掌握」与「生词本」状态，支持 JSON 导出备份与深色/浅色主题切换。

## 本地运行

纯静态网页，无需安装依赖，使用任意静态服务器即可运行：

```bash
python -m http.server 8080
```

然后在浏览器打开 `http://localhost:8080`。

## 数据来源与许可

- 词表：[New General Service List Project](https://www.newgeneralservicelist.com/) (Charles Browne, Brent Culligan, Joseph Phillips, CC BY-SA 4.0)
- 音标与中文释义：[ECDICT](https://github.com/skywind3000/ECDICT) (MIT)
- 真实双语例句：[Tatoeba](https://tatoeba.org/) (CC BY 2.0 FR)
