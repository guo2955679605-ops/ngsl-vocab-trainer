import csv
import json
import os
import re
from collections import defaultdict

RAW_DIR = r"C:\Users\29556\.gemini\antigravity\brain\46bcb6fe-90eb-462d-bec9-05760c117537\scratch\raw_data"
OUT_DIR = r"C:\Users\29556\.gemini\antigravity\scratch\ngsl-vocab-trainer\data"
os.makedirs(OUT_DIR, exist_ok=True)

TRAD_CHARS = set("這為們個來時會說國學開關進點與對從還將沒讓給裡麼嗎經過後發變業實問現題動當經頭樣書長見聽寫買賣車東門風雲電電話機師長氣無萬億數")

NOISE_TAGS = ("[网络]", "[计]", "[医]", "[法]", "[经]", "[化]", "[电]", "[机]", "[建]", "[军]", "[体]", "[生]")

CURATED_EXAMPLES = {
    "acceptable": [{"en": "Both sides agreed that the new proposal was acceptable.", "zh": "双方都认为这项新提议是可以接受的。"}],
    "acquisition": [{"en": "Language acquisition takes time and daily practice.", "zh": "语言习得需要时间和每天的练习。"}],
    "adjustment": [{"en": "We only need a small adjustment to make the plan work.", "zh": "我们只需要做一点小调整就能让计划顺利实施。"}],
    "administration": [{"en": "The university administration announced a new scholarship program.", "zh": "学校管理部门宣布了一项新的奖学金计划。"}],
    "adviser": [{"en": "She met with her academic adviser to choose next semester's courses.", "zh": "她和学术导师见面，商量下学期的选课。"}],
    "allege": [{"en": "Witnesses allege that the driver ran a red light.", "zh": "目击者声称那名司机闯了红灯。"}],
    "amendment": [{"en": "The committee voted to approve the amendment to the contract.", "zh": "委员会投票批准了合同的修订条款。"}],
    "assessment": [{"en": "The teacher gave us a quick assessment at the end of the unit.", "zh": "老师在单元结束时给我们做了一次简短的测评。"}],
    "attachment": [{"en": "Please check the PDF attachment I sent in the email.", "zh": "请查看我在邮件里发送的 PDF 附件。"}],
    "boost": [{"en": "A short walk outside can really boost your energy.", "zh": "到外面散一会儿步真的能提振精力。"}],
    "clause": [{"en": "Read every clause carefully before you sign the lease.", "zh": "签租房合同前要仔细阅读每一项条款。"}],
    "cluster": [{"en": "A small cluster of cafes opened near the subway station.", "zh": "地铁站附近开了一小片咖啡馆。"}],
    "commitment": [{"en": "Learning a language well requires a long-term commitment.", "zh": "学好一门语言需要长期的投入和坚持。"}],
    "compensation": [{"en": "Passengers received fair compensation for the flight delay.", "zh": "乘客因航班延误获得了合理的赔偿。"}],
    "constraint": [{"en": "We had to simplify the design due to budget constraints.", "zh": "由于预算限制，我们不得不简化设计。"}],
    "consultant": [{"en": "The company hired an outside consultant to review its workflow.", "zh": "公司聘请了一位外部顾问来审查工作流程。"}],
    "counsel": [{"en": "He sought legal counsel before starting his own business.", "zh": "他在创业前咨询了法律顾问。"}],
    "county": [{"en": "The public library serves residents across the entire county.", "zh": "这座公共图书馆为全县居民提供服务。"}],
    "coverage": [{"en": "Make sure your travel insurance includes medical coverage.", "zh": "请确保你的旅行保险包含医疗保障。"}],
    "dealer": [{"en": "We bought the used car from a local dealer.", "zh": "我们从当地一家经销商那里买了这辆二手车。"}],
    "deficit": [{"en": "Lack of sleep creates an energy deficit that is hard to ignore.", "zh": "睡眠不足会造成难以忽视的精力亏空。"}],
    "dimension": [{"en": "Please measure the exact dimensions of the room first.", "zh": "请先量一下房间的精确尺寸。"}],
    "diversity": [{"en": "The city is famous for its cultural diversity and great food.", "zh": "这座城市以多元文化和美食闻名。"}],
    "domestic": [{"en": "Domestic flights usually require less check-in time than international ones.", "zh": "国内航班通常比国际航班所需的值机时间更短。"}],
    "dramatic": [{"en": "There has been a dramatic improvement in air quality this year.", "zh": "今年的空气质量有了显著的改善。"}],
    "elsewhere": [{"en": "If this cafe is full, we can easily find a seat elsewhere.", "zh": "如果这家咖啡馆满座了，我们很容易在别处找到位子。"}],
    "establishment": [{"en": "The establishment of the new park made the neighborhood much livelier.", "zh": "新公园的建成让这个社区热闹了许多。"}],
    "estate": [{"en": "She works in real estate and helps families find new homes.", "zh": "她从事房地产行业，帮家庭寻找新居。"}],
    "exposure": [{"en": "Daily exposure to spoken English helps you think faster.", "zh": "每天接触英语口语有助于你更快地反应。"}],
    "facility": [{"en": "The sports facility has a swimming pool and a modern gym.", "zh": "这座体育场馆配有游泳池和现代化的健身房。"}],
    "flexible": [{"en": "Our team has flexible working hours so everyone can stay balanced.", "zh": "我们团队实行弹性工作时间，让大家能保持平衡。"}],
    "functional": [{"en": "The new app interface is simple, clean, and highly functional.", "zh": "新应用的界面简洁清爽，非常实用。"}],
    "guideline": [{"en": "Follow these simple guidelines to keep your account secure.", "zh": "按照这些简单的指南操作，以保护你的账号安全。"}],
    "highlight": [{"en": "Watching the sunrise from the mountain was the highlight of our trip.", "zh": "在山顶看日出是我们此行最精彩的时刻。"}],
    "historian": [{"en": "The historian spent ten years researching ancient trade routes.", "zh": "这位历史学家花了十年时间研究古代商路。"}],
    "holder": [{"en": "Passport holders can use the automated border gates.", "zh": "护照持有人可以使用自助通关闸机。"}],
    "incentive": [{"en": "Free shipping is a strong incentive for online shoppers.", "zh": "免运费对网购消费者来说是很有吸引力的激励。"}],
    "innovation": [{"en": "Continuous innovation keeps the product ahead of the market.", "zh": "持续创新让这款产品始终领先市场。"}],
    "instance": [{"en": "For instance, you can practice ten minutes every morning.", "zh": "例如，你可以每天早上练习十分钟。"}],
    "institution": [{"en": "This research institution has trained thousands of engineers.", "zh": "这家研究机构培养了数千名工程师。"}],
    "institutional": [{"en": "Real change often requires both personal effort and institutional support.", "zh": "真正的改变往往既需要个人努力，也需要制度支持。"}],
    "intervention": [{"en": "Early intervention can prevent a small problem from growing.", "zh": "及早干预可以防止小问题演变成大麻烦。"}],
    "involvement": [{"en": "Community involvement made the charity event a huge success.", "zh": "社区居民的积极参与让这场慈善活动大获成功。"}],
    "listener": [{"en": "Being a good listener is just as important as speaking clearly.", "zh": "善于倾听和清晰表达同样重要。"}],
    "maintenance": [{"en": "The website will be down for scheduled maintenance tonight.", "zh": "网站今晚将进行例行维护并暂停服务。"}],
    "measurement": [{"en": "Double-check every measurement before cutting the wood.", "zh": "锯木头前把每个尺寸都再核对一遍。"}],
    "mechanism": [{"en": "The lock uses a simple spring mechanism.", "zh": "这把锁采用了一个简单的弹簧机械结构。"}],
    "module": [{"en": "Each training module takes about twenty minutes to complete.", "zh": "每个培训模块大约需要二十分钟完成。"}],
    "narrative": [{"en": "The documentary builds a compelling narrative around real people.", "zh": "这部纪录片围绕真实人物构建了引人入胜的叙事。"}],
    "negotiate": [{"en": "They met on Monday to negotiate the terms of the partnership.", "zh": "他们周一见面商讨了合作条款。"}],
    "notion": [{"en": "I have no notion of how this machine works.", "zh": "我完全不知道这台机器是怎么运作的。"}],
    "output": [{"en": "The factory increased its daily output by twenty percent.", "zh": "这家工厂把日产量提高了百分之二十。"}],
    "personnel": [{"en": "Only authorized personnel are allowed inside the lab.", "zh": "只有获授权人员才能进入实验室。"}],
    "potentially": [{"en": "This new feature could potentially save users hours every week.", "zh": "这项新功能每周有望为用户节省数小时。"}],
    "preference": [{"en": "Do you have a preference for tea or coffee?", "zh": "你更喜欢喝茶还是咖啡？"}],
    "presumably": [{"en": "He didn't answer his phone, so he is presumably still in a meeting.", "zh": "他没接电话，大概还在开会。"}],
    "prior": [{"en": "No prior experience is required to join the beginner class.", "zh": "参加初级班不需要任何相关经验。"}],
    "prospect": [{"en": "She was excited about the prospect of living abroad.", "zh": "一想到要去国外生活，她就非常兴奋。"}],
    "protein": [{"en": "Eggs, beans, and fish are all great sources of protein.", "zh": "鸡蛋、豆类和鱼都是优质的蛋白质来源。"}],
    "provision": [{"en": "The hikers packed enough provisions for a three-day trip.", "zh": "徒步者们准备了够吃三天的补给品。"}],
    "qualification": [{"en": "Strong communication skills are a key qualification for this role.", "zh": "出色的沟通能力是这个岗位的关键任职条件。"}],
    "researcher": [{"en": "The researcher published her findings in a leading journal.", "zh": "这位研究员把她的发现发表在了一家顶级期刊上。"}],
    "retain": [{"en": "Reviewing words in context helps you retain them much longer.", "zh": "在语境中复习单词能帮助你把它们记得更久。"}],
    "scan": [{"en": "You can scan the QR code to open the menu on your phone.", "zh": "你可以扫描二维码在手机上查看菜单。"}],
    "sequence": [{"en": "Follow the steps in the exact sequence shown on the screen.", "zh": "严格按照屏幕上显示的顺序操作步骤。"}],
    "shareholder": [{"en": "The company will hold its annual shareholder meeting next month.", "zh": "公司将于下个月召开年度股东大会。"}],
    "stability": [{"en": "Regular exercise contributes to both physical health and emotional stability.", "zh": "规律运动有助于身体健康和情绪稳定。"}],
    "structural": [{"en": "Inspectors checked the old bridge for any structural damage.", "zh": "检查人员查看了这座旧桥是否存在结构损伤。"}],
    "studio": [{"en": "They recorded the podcast in a small home studio.", "zh": "他们在一间小型家庭工作室里录制了这期播客。"}],
    "subsequent": [{"en": "Subsequent updates fixed all the bugs reported by users.", "zh": "后续更新修复了用户反馈的所有问题。"}],
    "subsequently": [{"en": "The flight was delayed and subsequently canceled due to the storm.", "zh": "航班先是延误，随后因暴风雨被取消。"}],
    "substantial": [{"en": "She made substantial progress after practicing every day for a month.", "zh": "坚持每天练习一个月后，她取得了很大的进步。"}],
    "surprisingly": [{"en": "The exam was surprisingly easy compared to the practice tests.", "zh": "和模拟测试相比，这次考试出人意料地简单。"}],
    "technical": [{"en": "Please contact technical support if the error keeps appearing.", "zh": "如果这个错误反复出现，请联系技术支持。"}],
    "typically": [{"en": "It typically takes about thirty minutes to get to the airport.", "zh": "去机场通常需要大约三十分钟。"}],
    "uncertainty": [{"en": "Planning ahead helps reduce uncertainty during busy weeks.", "zh": "提前规划有助于减少忙碌周里的不确定性。"}],
    "variation": [{"en": "There is wide variation in pronunciation across different regions.", "zh": "不同地区的发音存在很大差异。"}],
    "versus": [{"en": "We compared the cost of renting versus buying a car.", "zh": "我们比较了租车和买车的成本。"}],
    "vessel": [{"en": "A large cargo vessel arrived at the harbor at dawn.", "zh": "一艘大型货轮在黎明时分抵达了港口。"}],
    "virtually": [{"en": "Virtually everyone in the room agreed with the suggestion.", "zh": "房间里几乎每个人都同意这个建议。"}],
    "visual": [{"en": "Using visual aids makes a presentation much easier to follow.", "zh": "使用视觉辅助工具能让演示更容易理解。"}],
    "voter": [{"en": "Every registered voter received information about the local election.", "zh": "每位登记选民都收到了关于地方选举的通知。"}],
    "similarly": [{"en": "The morning train was delayed, and similarly, the afternoon buses ran late.", "zh": "早班火车晚点了，同样地，下午的公交车也晚点了。"}],
    "segment": [{"en": "We divided the long presentation into three short segments.", "zh": "我们把这场漫长的演示分成了三个简短的部分。"}],
    "margin": [{"en": "They won the final game by a narrow margin of two points.", "zh": "他们以两分的微弱优势赢得了决赛。"}],
    "mortgage": [{"en": "They saved for five years before applying for a home mortgage.", "zh": "他们在申请住房抵押贷款前攒了五年的钱。"}],
}

def is_traditional_heavy(zh: str) -> int:
    return sum(1 for ch in zh if ch in TRAD_CHARS)

def clean_translation(trans: str) -> str:
    if not trans:
        return ""
    lines = [line.strip() for line in trans.replace("\\n", "\n").splitlines() if line.strip()]
    filtered = [l for l in lines if not any(tag in l for tag in NOISE_TAGS)]
    if filtered:
        lines = filtered
    return " / ".join(lines[:3])

def clean_definition(defn: str) -> str:
    if not defn:
        return ""
    lines = [line.strip() for line in defn.replace("\\n", "\n").splitlines() if line.strip()]
    return lines[0] if lines else ""

# 1. Load NGSL-Spoken (721 words)
spoken_words = []
spoken_en_defs = {}
with open(os.path.join(RAW_DIR, "NGSL-Spoken_1.2_en.csv"), "r", encoding="utf-8-sig") as f:
    reader = csv.DictReader(f)
    for idx, row in enumerate(reader, 1):
        w = row["Word"].strip()
        d = (row.get("Definition") or "").strip()
        if w:
            spoken_words.append((idx, w))
            if d:
                spoken_en_defs[w.lower()] = d

# 2. Load NGSL (2801 words) + inflected forms
ngsl_words = []
word_forms = defaultdict(set)
with open(os.path.join(RAW_DIR, "NGSL-1.01.csv"), "r", encoding="utf-8-sig") as f:
    reader = csv.reader(f)
    for idx, row in enumerate(reader, 1):
        forms = [c.strip().lower() for c in row if c.strip()]
        if not forms:
            continue
        head = forms[0]
        ngsl_words.append((idx, head))
        for fm in forms:
            if len(fm) >= 2 or fm in ("a", "i"):
                word_forms[head].add(fm)

all_target_words = set(w.lower() for _, w in spoken_words) | set(w.lower() for _, w in ngsl_words)
for w in all_target_words:
    word_forms[w].add(w)

# 3. Load ECDICT for all target words
ecdict = {}
with open(os.path.join(RAW_DIR, "ecdict.csv"), "r", encoding="utf-8-sig", errors="replace") as f:
    reader = csv.DictReader(f)
    for row in reader:
        w_orig = (row.get("word") or "").strip()
        w = w_orig.lower()
        if w in all_target_words:
            if w in ecdict and w_orig != w:
                continue
            ecdict[w] = {
                "phonetic": (row.get("phonetic") or "").strip(),
                "translation": clean_translation(row.get("translation") or ""),
                "definition": clean_definition(row.get("definition") or ""),
            }
            ex = row.get("exchange") or ""
            for part in ex.split("/"):
                if ":" in part:
                    _, val = part.split(":", 1)
                    val = val.strip().lower()
                    if val and len(val) >= 2:
                        word_forms[w].add(val)

# 4. Build inverted index of Tatoeba sentences
with open(os.path.join(RAW_DIR, "sentences.json"), "r", encoding="utf-8") as f:
    raw_sentences = json.load(f)

form_to_heads = defaultdict(set)
for head in all_target_words:
    for fm in word_forms[head]:
        form_to_heads[fm].add(head)

token_re = re.compile(r"[a-zA-Z]+(?:'[a-zA-Z]+)?")

candidates = defaultdict(list)
fallback_candidates = defaultdict(list)
seen_en_global = set()

for item in raw_sentences:
    if len(item) < 4:
        continue
    zh = (item[1] or "").strip()
    en = (item[3] or "").strip()
    if not en or not zh:
        continue
    en_key = en.lower()
    if en_key in seen_en_global:
        continue
    tokens = token_re.findall(en_key)
    n_tok = len(tokens)
    if n_tok < 2 or n_tok > 32 or "http" in en_key:
        continue
    seen_en_global.add(en_key)

    len_penalty = abs(n_tok - 9)
    trad_penalty = is_traditional_heavy(zh) * 4
    tom_penalty = 5 if ("tom" in tokens or "mary" in tokens) else 0
    score = len_penalty + trad_penalty + tom_penalty
    is_ideal = (4 <= n_tok <= 18) and not ("tom" in tokens and n_tok < 5)

    for tok in set(tokens):
        if tok in form_to_heads:
            for head in form_to_heads[tok]:
                exact_bonus = -3 if tok == head else 0
                sc = score + exact_bonus
                target_map = candidates if is_ideal else fallback_candidates
                lst = target_map[head]
                if len(lst) < 12:
                    lst.append((sc, en, zh))
                else:
                    worst_i = max(range(len(lst)), key=lambda i: lst[i][0])
                    if sc < lst[worst_i][0]:
                        lst[worst_i] = (sc, en, zh)

def build_entry(rank, word, is_spoken=False):
    w = word.lower()
    info = ecdict.get(w, {})
    phonetic = info.get("phonetic", "")
    zh = info.get("translation", "")
    en_def = spoken_en_defs.get(w, "") if is_spoken else info.get("definition", "")
    if not en_def:
        en_def = info.get("definition", "") or spoken_en_defs.get(w, "")

    cands = sorted(candidates.get(w, []), key=lambda x: x[0])
    if len(cands) < 2:
        cands += sorted(fallback_candidates.get(w, []), key=lambda x: x[0])

    examples = []
    used_zh = set()
    for _, en_s, zh_s in cands:
        if zh_s in used_zh:
            continue
        used_zh.add(zh_s)
        examples.append({"en": en_s, "zh": zh_s})
        if len(examples) >= 2:
            break

    if not examples and w in CURATED_EXAMPLES:
        examples = CURATED_EXAMPLES[w]

    return {
        "rank": rank,
        "word": word,
        "phonetic": f"/{phonetic}/" if phonetic else "",
        "zh": zh,
        "en": en_def,
        "examples": examples,
    }

spoken_data = [build_entry(r, w, is_spoken=True) for r, w in spoken_words]
ngsl_data = [build_entry(r, w, is_spoken=False) for r, w in ngsl_words]

print(f"NGSL-Spoken: {len(spoken_data)} words | missing zh: {sum(1 for x in spoken_data if not x['zh'])} | missing ex: {sum(1 for x in spoken_data if not x['examples'])}")
print(f"NGSL-Core:   {len(ngsl_data)} words | missing zh: {sum(1 for x in ngsl_data if not x['zh'])} | missing ex: {sum(1 for x in ngsl_data if not x['examples'])}")

with open(os.path.join(OUT_DIR, "ngsl-spoken.json"), "w", encoding="utf-8") as f:
    json.dump(spoken_data, f, ensure_ascii=False, separators=(",", ":"))

with open(os.path.join(OUT_DIR, "ngsl-core.json"), "w", encoding="utf-8") as f:
    json.dump(ngsl_data, f, ensure_ascii=False, separators=(",", ":"))

print("Done! Sizes:",
      os.path.getsize(os.path.join(OUT_DIR, "ngsl-spoken.json")),
      os.path.getsize(os.path.join(OUT_DIR, "ngsl-core.json")))
