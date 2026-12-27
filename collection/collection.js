/* 微缩提示词评测 · 收藏数据与交互 */
(function () {
  "use strict";

  const independentRunNote = "独立会话从开工计至首次交付，包含制作及验收。";

  const EXISTING_WORKS = [
    {
      id: "changqing-apartment",
      title: "常青公寓",
      subtitle: "被自然收回的城市街角",
      source: "哈尔莫尼亚",
      workDir: "works/changqing-apartment",
      thumb: "preview/hero-thumb.webp",
      prompt: [
        "1.请制作一个「被自然收回的城市街角」微缩场景，以第三视角观察整个场景，整体像一个可以自由拖拽、旋转、缩放观看的微缩三维模型 / 小型景观，没有任何 UI 界面元素。地面为一个完整的正方形底座，所有元素都搭建在这个底座上，底座侧壁可见断裂的柏油路面剖面、裸露的混凝土与钢筋、以及从边缘垂落的盘结树根与藤蔓，构图紧凑、层次清晰，整体呈现出小巧、精致、可收藏的模型感。画面风格为三渲二，强调浓厚的日式二次元动画氛围，材质干净，轮廓明确，色彩以通透的翠绿、青苔绿与暖阳金黄为主调，辅以水泥灰白、锈红作为点缀与对比。",
        "2.场景主体是一处荒废多年的城市街角：一栋三四层高的混凝土楼房半塌，露出楼板断面与内部空间；一株巨大的老榕树自建筑中央破顶而出，树冠撑起整个场景的顶部，气根沿外墙垂落缠绕，把废墟和树木长成了一体。街角元素包括：爬满爬山虎与三角梅的外墙、断裂的天桥残段、歪斜的路灯与红绿灯（灯罩碎裂仍高悬）、锈蚀的公交站牌、玻璃碎裂并从内部长出杂草的自动贩卖机、被藤蔓吞没的报刊亭、倒地的立柱广告牌与熄灭的霓虹招牌残骸、生锈的自行车与堆叠轮胎、翻倒的路障、苔藓覆盖的石阶与花坛、被顶开的井盖、从地面裂缝涌出汇成小水潭的清澈溪流（潭边有鹅卵石、水生植物与几尾小鱼）、半埋入土中的旧汽车（车顶积土长出灌木与野花）、垂落的电线被藤蔓当作藤架、墙面残留褪色涂鸦与斑驳标语。",
        "3.街道不需要太大，但要有明确的街角转折感，像日式动画里常见的「废墟探险」一角。不要人物，但建筑内部一定要有足够内容，并且可以透过破碎的落地窗、坍塌的墙洞与楼板缺口清楚看到室内。室内可见曾经的生活痕迹：倒塌的货架、锈蚀的冰柜、翻倒的桌椅、积灰的沙发与旧钢琴、坠落的吊灯、爬满苔藓的瓷砖地面、墙上歪斜的时钟与相框、角落的木箱与散落书页。室内地面积水成浅塘，波光反射到天花板上缓缓摇曳；阳光从屋顶破洞与叶隙灌入，形成数道清晰的丁达尔光柱，光柱中漂浮着细小尘埃与蒲公英绒毛；植物从窗口向室内蔓延，蕨类、苔藓与野花沿墙根铺开。",
        "4.要让废墟内部显得明亮、通透、生机勃勃，与外部浓密树荫下的清凉阴影形成鲜明的明暗层次，营造出「秘密基地」般的隐秘感与治愈感。美术风格重点强调：高精细建模、三渲二卡通渲染、清晰但柔和的轮廓线、细腻而简洁的材质层次（湿润苔藓、粗糙水泥、锈蚀金属、逆光下半透明的嫩叶、清澈水体）、强烈的透光感与体积光表现、暖金色阳光与青绿阴影的冷暖对比、地面与墙面上边缘锐利的斑驳光斑。整体气质应偏向安静、明亮、充满生命力，带一点文明退场后的怅然，但依然温柔而积极，像一幕被定格下来的日本动画午后街角场景模型。"
      ].join("\n\n"),
      // 2026-11-19：原「Gemini 版」经核对与这份同源，已从目录撤下；
      // 文件与两张预览图存档在 _local/backups/备份-撤下常青Gemini版-20261119-0236PST/。
      variants: [
        {
          id: "deepseek",
          model: "DeepSeek V4.1 Flash 1017 Max",
          agent: "DeepSeek Harness",
          duration: "1 小时 01 分",
          tokens: "85.6M",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "resin-harbor",
      title: "树脂港湾",
      subtitle: "封在透明树脂里的地中海海湾小村",
      source: "本工作室原创",
      workDir: "works/resin-harbor",
      thumb: "preview/hero-thumb.webp",
      prompt: [
        "1.请制作一个「静泊」微缩场景：一块透明树脂里的地中海海湾小村，有暖色石屋、各式瓦顶、礁石海岸、木码头与渔船。以第三视角观察整个场景，整体像一件可以自由拖拽、旋转、缩放观看的微缩三维模型，不要多余的界面元素；若需要标题，只在角落安静地写上「静泊」。所有景物都安放在这一整块树脂里，侧面能看见厚度与被封住的水色，构图紧凑、精致，像一件可收藏的模型。",
        "2.这一次请你设计村子的布局，不要复用某一套固定排法，每次都应当是一个不一样的小村。陆地在后、海水在前，房子落在礁石凹湾后的坡地上。可以是后排高地上一座主角大屋、左右两座较高的房子形成双峰、沿岸疏疏落落、聚在码头旁边，或高处有一栋带着小尖塔的屋子——只取一种作为主结构，不要把几种想法堆在一起。石屋大约四五栋到七八栋，要有一栋明显更大更高，其余体量递减、前后错落，不要排成一条直线。屋顶以人字或四坡为主，可以偶尔出现平顶或小尖塔；瓦色以陶土、锈红、浅杏为主，只轻轻点缀别的颜色，不要全村花花绿绿。墙面保持暖米色，不要冷白。门大多朝向海，只有转角或坡边的少数房子可以侧过身去。",
        "3.用树、灌木和门前的陶盆把村子填得有生活气息，但不要堵塞石阶和码头登岸处。通常有一道木码头伸进海里，可长可短，也可以再向一侧伸出横栈桥；码头上可以有木箱、鱼笼、绳卷或木桶。一艘渔船泊在栈桥旁，也可以在另一侧再停一条更小的船。海水是透明树脂，可以偏薄荷、浅青、翠绿或略蓝；光线可以是清亮的正午、偏暖的金辉，或更柔的白光。岸边可以有细碎泡沫，水底可以有轻轻晃动的光斑。不要人物。",
        "4.整体气质仍然是「静泊」：安静、清澈，像一件封在树脂里的海湾标本，只是这一次村子怎么落在坡上、码头如何伸出去，由你来决定。请交付一个可直接打开的完整 HTML 文件，让人能围着模型旋转观看；着重表现树脂的透明与厚度、石屋和码头的模型感，以及这一次布局自己的节奏。不必沿用任何固定程序或数据格式，实现方式由你决定。"
      ].join("\n\n"),
      variants: [
        {
          id: "deepseek",
          model: "DeepSeek V4.1 Flash 1017 High",
          agent: "DeepSeek Harness",
          duration: "36 分 32 秒",
          tokens: "36.7M",
          href: "index.html",
          poster: "preview/hero-stage.webp",
          routeIds: ["jingbo-random-v2"]
        }
      ]
    },
    {
      id: "rainy-konbini",
      title: "雨夜便利店街角",
      subtitle: "三渲二日式便利店微缩模型",
      source: "linux.do @sallyn",
      sourceUrl: "https://linux.do/t/topic/2887778",
      workDir: "works/rainy-conbini",
      thumb: "preview/hero-thumb.webp",
      prompt: [
        "请制作一个雨夜便利店街角小场景，以第三视角观察整个场景，整体像一个可以自由拖拽、旋转、缩放观看的微缩三维模型 / 小型景观，没有任何UI界面元素。地面为一个完整的正方形底座，所有元素都搭建在这个底座上，构图紧凑、层次清晰，整体呈现出小巧、精致、可收藏的模型感。画面风格为三渲二，强调浓厚的日式二次元动画氛围，材质表现干净，轮廓明确，色彩柔和但富有夜景霓虹的层次感。",
        "场景主体是一处日式便利店街角，便利店位于底座的视觉中心，外部有典型的日式街角元素：便利店招牌、玻璃橱窗、自动门、屋檐雨棚、门口地垫、自动贩卖机、自行车、雨伞架、垃圾桶、路灯、电线杆、电线、路牌、街角护栏、停车位、排水沟、积水路面、反光斑马线、小巷入口、空调外机、小型公告栏或海报栏等。街道不需要太大，但要有明确的街角转折感，像日本动画里常见的夜晚社区一角。",
        "不要人物，但便利店内部一定要有足够内容，并且可以透过大面积玻璃窗清楚看到店内。店内可见典型便利店陈设，例如：整齐排列的货架、饮料柜、便当区、饭团和零食陈列、收银台、咖啡机、杂志架、宣传海报、店内灯箱、冰柜、关东煮柜台、地面导视、储物柜或后场门等。要让便利店内部显得明亮、温暖、真实、充实，与室外潮湿昏暗的雨夜形成鲜明对比，营造出非常典型的日式动画雨夜氛围。",
        "美术风格重点强调：高精细建模、三渲二卡通渲染、清晰的轮廓线、细腻但简洁的材质层次、湿润的夜景反光、暖色室内灯光与冷色雨夜街景对比、浓厚的二次元日常场景感。整体气质应偏向安静、治愈、带一点都市夜晚孤独感但依然温暖，像一幕被定格下来的日本动画街角场景模型。",
        "加入一些基础动效来增强生命力：持续降雨、屋檐滴水、地面积水波纹、便利店招牌或灯箱轻微闪烁、自动门偶尔开合、雨水沿玻璃滑落、街道路面积水反射灯光、远处交通信号灯微弱变化等。整体效果应像一个静止而精致的三维微缩世界，但带有恰到好处的细微动态，突出其三渲二、二次元、雨夜、便利店、街角、小巧精致的核心特征。"
      ].join("\n\n"),
      variants: [
        {
          id: "workbuddy",
          model: "DeepSeek V4.1 Flash 1017 Max",
          agent: "WorkBuddy",
          duration: "47 分 43 秒",
          tokens: "56.53 积分",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "deepseek-harness",
          model: "DeepSeek V4.1 Flash 1017 High",
          agent: "DeepSeek Harness",
          duration: "34 分 35 秒",
          tokens: "27.15M",
          href: "works/rainy-conbini-clean/index.html",
          thumb: "works/rainy-conbini-clean/preview/hero-thumb.webp",
          poster: "works/rainy-conbini-clean/preview/01-default.png",
          routeIds: ["rainy-konbini-clean"]
        },
        {
          id: "tsukimi-mart",
          model: "GPT-6.2 Astra Ultra",
          agent: "Codex",
          date: "2026-11-24 04:04:05 PST",
          dateNote: independentRunNote,
          uniquePoint: "月见町二丁目的雨夜街角，便利店的暖光越过玻璃，落在路面积水和斑马线上。",
          duration: "22 分 20 秒",
          tokens: "3,123,277",
          href: "works/tsukimi-mart/index.html",
          thumb: "works/tsukimi-mart/preview/hero-thumb.webp",
          poster: "works/tsukimi-mart/preview/hero-stage.webp",
          routeIds: ["tsukimi-mart"]
        }
      ]
    },
    {
      id: "hakurei-shrine",
      title: "博丽神社微缩庭院",
      subtitle: "神社院落 + 像素灵梦扫地",
      source: "linux.do @sallyn（测试帖；发帖人称原始提示词，原作者未核实）",
      sourceLabel: "linux.do @sallyn",
      sourceUrl: "https://linux.do/t/topic/2892710",
      workDir: "works/hakurei-shrine",
      thumb: "preview/hero-thumb.webp",
      prompt: [
        "请使用 Three.js 制作一个完整的博丽神社微缩三维场景。",
        "场景必须建立在一个完整的正方形底座上，底座拥有清晰的石砌侧面、木制夹层和轻微圆角，整体构图紧凑但具有明显的前后层次。神社主体位于底座后方偏中央，前方为开阔参道和庭院，形成“前低后高”的微缩景观构图。",
        "请制作一个博丽神社完整场景，以第三视角观察整个场景，整体像一个可以自由拖拽、旋转、缩放观看的微缩三维模型 / 小型景观，没有任何 UI 界面元素。地面为一个完整的正方形底座，所有元素都搭建在这个底座上，构图紧凑、层次清晰，整体呈现出小巧、精致、可收藏的模型感。整体画面风格为三渲二，强调浓厚的日式二次元动画氛围，材质表现干净，轮廓明确，色彩柔和但富有层次，呈现出一种宁静、灵动、带有幻想乡气息的场景感。",
        "场景主体是博丽神社本殿与前院区域，神社建筑位于底座的视觉中心稍后方，前方有清晰的参道与庭院空间，整体是一个完整但不过分庞大的神社小景观，像日本动画中常见的神社场景被精致地浓缩为一个小型立体模型。场景中应包含典型的博丽神社要素：标志性的红白配色神社本体、黑灰色或深色屋顶、宽大的屋檐、正面台阶、赛钱箱、注连绳与纸垂、神社铃、木制拉绳、正门前的开阔平台、神社前的鸟居、通往神社的石板参道、石阶、石灯笼、树木、灌木、石块、围栏、手水舍或简化净手区域、小型告示牌、绘马架、御神签架、扫帚或清扫工具、边缘的小路、角落里的落叶或花瓣、神社侧面的仓库 / 小屋 / 社务所外部结构等。街景不要出现，重点是一个完整而紧凑的神社院落，并带有明显的空间前后层次与高低起伏。\n 神社建筑本体一定要有足够细节，并且从外部就能清晰感受到其作为神社的完整性。正殿前方可见赛钱箱、铃绳、神社门扉、木地板、台阶、栏杆、屋檐结构，建筑侧面和周边可以布置一些能够增强真实感的要素，例如木制侧墙、纸拉门、侧窗、储物箱、木桶、宣传告示、祭典灯笼、简化的社务所入口等。即使不重点展示室内，也要让整个神社看起来充实、真实、可居住、可维护，而不是单纯一个空壳建筑。前院区域应有明显的神社活动痕迹：例如参道两旁植被、轻微磨损的石板路、整洁但不死板的地面、边缘的小石堆、祈愿相关设施等，使整个空间具有生活感与信仰场所的静谧感。\n在场景中加入一些基础动效来增强生命力，但整体仍然保持“精致静态模型”的观感：例如树叶轻微摇动、绘马与纸垂轻轻晃动、神社铃绳轻微摆动、几片花瓣或落叶缓慢飘动、远处薄云缓慢移动、屋檐下灯笼轻微闪烁、参道边草叶轻微起伏、光影缓慢变化等。如果想加强幻想乡氛围，也可以加入非常克制的微弱灵性细节，例如空气中的微小光点、极淡的灵气粒子、神社周围若有若无的柔和漂浮感，但不能喧宾夺主。整体效果应像一个静止而精致的三维微缩世界，带有恰到好处的细微动态，突出其三渲二、二次元、博丽神社、幻想乡、小巧精致、完整场景的核心特征。\n在庭院前方加入 Q 版像素风格的博丽灵梦：\n- 使用二维像素角色图集或像素立牌， - 角色保持博丽灵梦的红白巫女服、深棕色头发、巨大红色蝴蝶结、白色袖套和红色鞋子\n- 角色采用受光的二维面片，能够接受场景光照并产生柔和的透明轮廓阴影\n- 使用一组低帧率像素动作帧表现扫地\n- 角色不能固定在一个位置\n- 扫几轮后，在前院附近的小范围内轻轻跳到新的空地\n- 跳跃包含起跳预备、腾空、落地缓冲\n- 角色脚底始终贴合地面或石板高度\n- 跳跃时影子留在地面并随着高度变化而变淡、变大\n- 扫地时推动附近的落叶或花瓣\n- 经过几轮后在停顿阶段改变扫地朝向，让她左右方向交替扫地\n- 角色加入非常轻微的呼吸、重心转移、裙摆和蝴蝶结律动，不要完全静止，也不要大幅度夸张动画\n- 角色像素画的黑色轮廓和鲜艳程度要适度降低，使其与三渲二神社场景统一"
      ].join("\n\n"),
      variants: [
        {
          id: "deepseek",
          model: "DeepSeek V4.1 Flash 1017 Max",
          agent: "DeepSeek Harness",
          duration: "1 小时 45 分 18 秒",
          tokens: "62.3M",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "fuji-lake",
      title: "富士山前小湖",
      subtitle: "春日风景微缩沙盒",
      source: "HTML 建模画廊 / vibe-demo 单页作品，页面作者标记为 @hit10567。只引用这一条作品页。",
      sourceLabel: "HTML 建模画廊 @hit10567",
      sourceUrl: "https://html.happy-pet.fun/work/mvccr91i059c96f2",
      workDir: "works/fuji-lake",
      thumb: "preview/hero-thumb.webp",
      prompt: [
        "用 Three.js 制作一个可交互的微缩景观沙盒。",
        "请制作一个「富士山前小湖」的微缩立体场景，以第三视角观察整个景观，整体像一个可以自由拖拽、旋转、缩放观看的微缩三维模型或小型景观盒，没有任何 UI 界面元素，无按钮、无面板、无文字提示、无进度条，打开即是纯粹的场景本身。",
        "底座与构图：地面为一个完整的正方形底座，四周有干净的切面，像一块被切割下来的小型地景模型。所有元素都搭建在这个底座之上，不可超出边界、不可悬空漂浮。构图紧凑、层次清晰：富士山位于底座后方偏中，作为视觉最高点与背景锚点；小湖位于底座中央偏前，占据主要面积；环绕公路沿湖岸呈弧形或环形延伸，从画面前景绕到侧面直至山脚方向，形成明确的纵深引导线；樱花树分布在湖岸、公路两侧与山脚缓坡。整体呈现出小巧、精致、可收藏的模型感。",
        "画面风格：三渲二卡通渲染风格，浓厚的日式动画氛围。要求清晰的轮廓描边、干净的色块、简洁但细腻的材质层次。画面饱和度高但不晕眩，色彩明亮鲜艳、层次分明，避免高对比刺眼、避免过曝泛白、避免暗部死黑。整体色调偏向春日晴天：天空为通透的渐变蓝，湖水为清亮的青蓝色，樱花为柔和粉白，山体为沉稳的靛蓝与雪白，公路为浅灰，草地为明快的嫩绿。光影柔和，阴影边缘干净，不追求写实物理，而追求动画赛璐璐的干净质感。",
        "场景主体元素，要求精致建模，不是简单几何体拼贴：",
        "富士山：典型的对称圆锥形火山，山顶有清晰的雪冠，雪线呈自然的不规则锯齿状向下延伸，山体有细微的沟壑、起伏与冷色渐变，避免做成一个光滑的圆锥。要有体积感与庄严感。",
        "小湖：湖面平整并有细微的水面波动，能倒映富士山与樱花的模糊轮廓，湖岸线自然弯曲，岸边有浅滩、碎石、水草或小木栈桥等细节。",
        "环绕公路：柏油路面，有清晰的白色中心虚线与边缘实线，路面有轻微磨损质感。公路上有护栏、路桩、路灯或反光标志，沿湖弧线自然转折，有明确的走向与纵深。",
        "樱花树：多棵，形态各异，树干有自然的弯曲与分叉，树冠由多层蓬松的粉白花团构成，不是单纯的球体。近处的树要更精细，远处的可适当简化。",
        "补充元素：山脚的小片森林或灌木、湖边的石块、草地色块、路径、远处的云、天空中的日轮或光晕、偶尔出现的电线杆或小亭子等，用于丰富层次，但不可喧宾夺主。",
        "动态效果，基础动效用于增强活力：持续飘落的樱花花瓣，花瓣有旋转、摇摆、随风漂移的轨迹，落至地面或水面后自然消失或停留；湖面持续细微起伏的水波，以及被风吹动的水面高光变化；天空中偶尔飞过的鸟群，以简单剪影或卡通模型呈现，做缓慢的滑翔移动；公路上有车辆沿环形公路行驶，一到三辆即可，车身有颜色差异，行驶路线贴合弯道，速度平稳，可循环；樱花树树冠有极轻微的随风摆动；云缓慢漂移，光线保持稳定柔和，不做剧烈变化。",
        "整体效果应像一个静止而精致的微缩世界，但带有恰到好处的细微动态，突出其三渲二、日漫、富士山、小湖、环湖公路、樱花、微缩景观的核心特征。整体气质应偏向清新、治愈、明亮、有春天活力，像一幕被定格下来的日本动画风景镜头。",
        "交互与沙盒：鼠标左键拖拽绕场景旋转视角，使用轨道控制；鼠标滚轮缩放远近，可拉近到欣赏富士山与樱花的细节，也可拉远看到整个底座的完整轮廓；可选右键拖拽平移；禁止出现任何 UI 元素，不显示操作说明、不显示坐标轴、不显示性能面板；视角有合理的俯仰角限制，避免穿到底座下方或翻转。",
        "技术约束：使用 Three.js 实现，输出为单个可直接运行的 HTML 文件，内联 JS，通过 CDN 引入 three.js 及必要的 OrbitControls；卡通渲染使用自定义着色器或 MeshToonMaterial 配合描边，如背面放大法或边缘检测，保证轮廓线清晰；所有几何体尽量用基础几何体加程序化变形生成，不依赖外部模型与贴图文件；动效使用 requestAnimationFrame 驱动，性能友好，中端设备可流畅运行；代码结构清晰、模块化，便于后续单独调整富士山、湖、公路、樱花树、动效等部分。"
      ].join("\n\n"),
      variants: [
        {
          id: "deepseek",
          model: "DeepSeek V4.1 Flash 1017 High",
          agent: "DeepSeek Harness",
          duration: "2 小时 05 分 44 秒",
          tokens: "68.3M",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "qilou-guangzhou-dusk",
      title: "黄昏雨后广州骑楼",
      subtitle: "写实骑楼老街 + 音乐联动",
      source: "HTML 建模画廊 / vibe-demo 单页作品，页面作者标记为 @CRF2004。此处只引用这一条公开作品页，不是搬运整个画廊仓库。",
      sourceLabel: "HTML 建模画廊 @CRF2004",
      sourceUrl: "https://html.happy-pet.fun/work/mven8ol9db1d5844",
      workDir: "works/guangzhou-arcade",
      thumb: "preview/hero-thumb.webp",
      prompt: "请制作一个单文件 HTML 微缩三维场景（Three.js 走 CDN importmap，零构建，双击即运行），主题：黄昏雨后广州骑楼老街微缩模型，写实风格。\n\n【交付形态】沙盒式微缩场景，第三视角；鼠标拖拽旋转、滚轮缩放；无任何 UI，仅底座正面一个极简圆形播放键，旁边一个同样极简的小音符按钮（点击选择本地音频文件）。\n\n【底座】完整的正方形底座，边长 12 个单位；顶面为深灰色石板路质感，雨后湿润带反光（roughness 0.25）；路中央有 3~4 处积水洼（镜面反射材质）；一条斑马线斜穿底座前方。\n\n【建筑】底座一侧，一排三层骑楼（共三栋，每栋宽约 3 个单位）：\n- 米黄色外墙，每层 5 个拱形柱廊，拱券线条清晰；\n- 二楼阳台为雕花混凝土栏杆；三楼晾衣绳上挂 4~5 件衣服（T恤、衬衫），轻微摆动；\n- 一楼商铺：第一间\"老字号云吞面\"（暖黄色灯箱招牌，透出灯光的玻璃门）；第二间\"凉茶铺\"（深色木质竖招牌，门口两个陶缸）；第三间\"生果档\"（门口摆 3 筐水果：橙子、荔枝、龙眼，颗粒分明）；\n- 墙面细节：2 台空调外机、电表箱、墙缝水渍；头顶 5~6 根电线交错下垂。\n\n【街道】一盏复古路灯立在路边（已点亮，暖光，光晕柔和）；一辆自行车斜靠在骑楼柱子上；不要人物。\n\n【光影】黄昏蓝调时刻：背景为深蓝到橙红的渐变天空（余晖在地平线处）；商铺灯箱暖黄、路灯暖黄，与蓝调环境形成冷暖对比；所有湿润表面带反射。\n\n【音乐联动】Web Audio API 实时分析：低频能量 → 路灯与灯箱光晕的呼吸幅度；高频能量 → 招牌霓虹闪烁强度；节拍 → 积水洼泛起一圈涟漪。必须包含演示模式：无音频时用合成振荡器模拟频谱，保证双击打开即有完整动态。\n\n【动效】衣服下摆轻摆、电线微晃、云影缓慢掠过、偶尔一只鸟从画面上方掠过。\n\n【负约束】单个 HTML 文件；无外链字体；无加载界面；无第三方统计代码。",
      variants: [
        {
          id: "deepseek",
          model: "DeepSeek V4.1 Flash 1017 High",
          agent: "DeepSeek Harness",
          duration: "51 分 40 秒",
          tokens: "47.0M",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "foodtruck-night-market",
      title: "拾光夜市",
      subtitle: "深夜餐车街 + 沿街点单",
      source: "作者仓库 KoriIku/night-market 中的 docs/prompt-night-market.md。作者自己标明这是改写版。",
      sourceLabel: "GitHub @KoriIku",
      sourceUrl: "https://github.com/KoriIku/night-market/blob/master/docs/prompt-night-market.md",
      workDir: "works/night-market",
      thumb: "preview/hero-thumb.webp",
      prompt: "# 改写版提示词：餐车夜市 × 暖光 × 人间烟火\n\n> 由「春季晴天 × 满开樱花 × 复古路面电车」参考提示词改写，用于本项目场景生成与美术对齐。\n> 要点：45 度是**观察视角**，不是街道本身；夜市由**餐车**组成，不用店铺。\n\n## 速查要点\n\n- 形式：微缩模型 + 正方形底座 + 第三视角，可拖拽旋转缩放；场景内不含任何 UI。\n- 视角：街道笔直，相机约 45 度斜俯视环绕（斜的是视角，不是街道）。\n- 主体：一条直街 + 十台手推餐车（烤冷面、烤串、冰粉、卤味、柠檬茶、果切、套圈、炸串、臭豆腐、糖炒栗子）。\n- 餐车：轮子、木台面、低矮雨棚、小便签招牌、纸灯笼、炉灶/铁板/汤锅/冰柜、碗碟食材、摊主剪影；低矮通透，不做墙面门帘，俯视不挡视线。\n- 灯光：灯笼串 + 摊位灯泡 + 招牌灯箱 + 二楼窗光 + 地面暖色光池 + 少量霓虹，整条街要亮。\n- 动效：蒸汽油花、灯笼微闪、价签轻摆、地面光斑、偶有自行车或剪影路人；主角是唯一走动的人。\n- 游戏约束：点击或触屏走位、相机跟随可环绕缩放、靠近餐车唤出菜单。\n- 气质：安静又热闹，人间烟火，温暖治愈，二次元日常番。\n\n请制作一个「深夜餐车夜市 × 暖黄灯火 × 人间烟火」的微缩三维场景模型，它同时是一款网页轻量小游戏的可玩场景。\n\n整体形式：以第三视角观察整个场景，像一块可以自由拖拽、旋转、缩放的微缩模型，摆在一块完整的正方形底座上。底座边缘做一圈细装饰线，四周是低矮的沿街楼房与楼顶细节（水箱、空调外机、招牌、天线），构图紧凑、层次清晰，有小巧、精致、可收藏的模型感。场景自身不带任何 UI 元素；菜单、猜价和小票属于游戏外层界面，不属于这个模型。\n\n观察视角：街道本身是笔直的，沿底座中线铺开；相机以约 45 度的斜俯视角环绕观察，让街道在画面里自然形成斜向的透视。相机可以绕场景旋转、拉近拉远。\n\n画面风格：三渲二卡通渲染，浓厚的二次元日常番氛围；材质干净，轮廓线明确，色彩柔和但有夜景霓虹的层次感；以暖黄灯光为主调，冷蓝夜色作背景衬托。\n\n场景主体是一条笔直的夜市街道，两侧一共十台餐车：烤冷面、烤串、冰粉、卤味称重、柠檬茶、果切、套圈、炸串、臭豆腐、糖炒栗子。每一台餐车要像真正的手推餐车：带轮子的车体、木质台面、低矮的条纹雨棚、小小的招牌灯箱与手写价签、挂在车边的纸灯笼、炉灶或铁板或汤锅或冰柜、碗碟与食材道具、车边挂着塑料袋和抹布，摊主是站在车后的简单剪影。餐车朝街道摆放，车体低矮通透，不做立起的墙面、不做门帘，俯视时要能直接看到车上的食物与台面，视线不被遮挡。\n\n车与车之间留出走道，街道上摆塑料凳、矮桌、货箱、垃圾桶；街角有自行车、自动贩卖机、盆栽与电线杆，电线从头顶穿过。\n\n灯光是重点，整条街要被点亮：灯笼串横跨街道，餐车的灯泡与招牌灯箱发亮，二楼窗户透出暖光，地面上是一滩滩暖色光池，少量霓虹点缀。画面要亮，但仍然保留夜色与烟火气。\n\n动效：铁板与汤锅持续冒蒸汽和油花；灯笼与灯串轻微闪烁；餐车上的布旗、价签随风轻摆；地面光斑缓慢移动；偶尔有一辆自行车或一位剪影路人经过。主角是这条街上唯一会走动的人，其余都是静态剪影，让场景既热闹又安静。\n\n游戏需求：主角可以在街道上走动（点击或触屏走位），相机跟随主角并支持自由环绕与缩放；走近餐车时，餐车的价签与菜单可以被唤出。\n\n气质：安静的夜晚、热闹的烟火、温暖治愈，像一幕被定格下来又轻轻流动的动画街景模型。",
      variants: [
        {
          id: "deepseek",
          model: "DeepSeek V4.1 Flash 1017 High",
          agent: "DeepSeek Harness",
          duration: "1 小时 44 分",
          tokens: "87.3M",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "shenzhen-voxel-night-market",
      title: "深圳雨后体素夜市",
      subtitle: "默认 30 秒电影运镜的体素沙盘",
      source: "作者仓库 KostiKoNeuro/kimi-vs-astra 的 prompts/2a-diorama.md。",
      sourceLabel: "GitHub @KostiKoNeuro",
      sourceUrl: "https://github.com/KostiKoNeuro/kimi-vs-astra/blob/main/prompts/2a-diorama.md",
      workDir: "works/shenzhen-voxel-night-market",
      thumb: "preview/hero-thumb.webp",
      prompt: "# Visual Test - Night Market Voxel Diorama\n\nCreate a beautiful, atmospheric **3D voxel diorama of a busy night market in Shenzhen**, rendered in the browser.\n\nPicture a small, dense block of the city at night after the rain: food stalls with steam rising from woks and noodle pots, glowing neon signs and paper lanterns, tangled overhead wires, scooters weaving through, small voxel people walking, eating and bargaining, wet ground reflecting the lights, residential towers with lit windows rising behind.\n\nThe core fantasy is:\n\n**a tiny living world you want to pause and look at for a long time.**\n\nRequirements:\n\n- Everything is built from voxels (cubes) and generated procedurally in code. No external models, images or textures.\n- The scene must feel alive: moving people and scooters, flickering signs, steam, smoke or light rain, small details that reward a closer look.\n- **Cinematic mode by default:** when the page opens, the camera performs a smooth, seamless **30-second looping flythrough** that shows the best views of the diorama. No UI visible in this mode.\n- Press **C** to switch to free orbit camera control, press **C** again to return to the cinematic loop.\n- Lighting and mood are the priority: night atmosphere, warm and neon light sources, glow, depth.\n- Smooth performance on a modern desktop.\n- Deliver one `index.html` that runs from a simple local HTTP server. Libraries from a public CDN are allowed.\n\nComposition, details, color palette, camera path and all technical decisions are yours.\n\nDo not ask questions. Build it, run it, watch the full 30-second loop, and fix anything that looks broken before finishing.",
      variants: [
        {
          id: "gemini",
          model: "Gemini 4 Neon High",
          agent: "Antigravity",
          duration: "19 分 01 秒",
          tokens: "4.8M",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "minimax-code-m4-max",
          model: "MiniMax-M4 Max",
          agent: "MiniMax Code",
          date: "2026-12-03 22:24 PST",
          dateNote: "2026-12-03 21:09 PST 开工，22:24 PST 交付；子任务（worker 智能体），耗时为首条用户消息至末条助手消息的墙钟时间，未剔除等待。目录接入另计。",
          uniquePoint: "30 秒循环首尾真正无缝：接缝处位置差 0.002 单位，跨缝前后的速度是 23.98 与 23.94 u/s；运镜路径不穿过任何体素，速度在 8.8–30 u/s 之间无跳变。",
          duration: "74 分 31 秒",
          durationNote: "首条用户消息至末条助手消息的墙钟时间",
          tokens: "35,667,241",
          tokensNote: "含缓存读取；按会话 messages.jsonl 各次请求 usage 汇总",
          modelNote: "会话记录标识为 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort max",
          href: "works/shenzhen-voxel-night-market-minimax-code-m4-max/index.html",
          thumb: "works/shenzhen-voxel-night-market-minimax-code-m4-max/preview/hero-thumb.webp",
          poster: "works/shenzhen-voxel-night-market-minimax-code-m4-max/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "harukaze-station",
      title: "春風駅乡村车站",
      subtitle: "低多边形漂浮地块 · 列车循环与日夜切换",
      source: "jasonzhu.ai 提示词页（页面称转自原帖作者回复、保持原语言未改；原作者账号未核实，不擅自署名）",
      sourceLabel: "jasonzhu.ai",
      sourceUrl: "https://jasonzhu.ai/en/prompts/claude-opus-5-5/2111965632338292943",
      workDir: "works/harukaze-station",
      thumb: "preview/hero-thumb.webp",
      prompt: "Build a single self-contained HTML file: an interactive low-poly 3D diorama of a rural Japanese railway station in spring, using Three.js (ES modules from a CDN). No external models or images — generate all geometry from primitives in code and paint textures (grass, signs) on <canvas>.\n\nStyle: a floating diorama block (grass top, layered earth and stone sides) on a soft pastel sky gradient. MeshToonMaterial with a 3-step gradient map, dark ink outlines (OutlineEffect), soft directional shadows, bright saturated palette.\n\nScene:\n- A single railway track across the block, running into green tunnel hills with concrete portals at both ends.\n- Concrete platform with a yellow tactile strip, a shelter with a corrugated roof, benches, a hanging clock, a small station building with a teal gable roof and a \"春風駅\" sign, a station name board (はるかぜ / Harukaze, with neighbouring stations), vending machines, bins, lamps, fence.\n- A road crossing the track with a level crossing: striped poles, crossbuck, red flashing lamps, barrier arms; road markings and \"止まれ\".\n- Utility poles with sagging wires, overhead catenary, small village houses, a vegetable patch, bushes, and cherry trees with puffy pink blob crowns and fallen petals painted on the grass.\n\nAnimation:\n- A two-car commuter train (white with a pink stripe, pantograph) comes out of one tunnel, stops at the platform, then departs into the other; clipping planes hide it inside the tunnels. Loop every ~32 s.\n- Crossing lamps blink alternately and the arms lower before the train passes, then rise.\n- ~460 instanced sakura petals drifting in the wind.\n- Slow auto-orbit camera; OrbitControls for drag and zoom.\n\nUI (English): bottom-left title \"春風駅 / Harukaze Station\" with a small caption; bottom-right glass toolbar with Day / Night, Orbit on/off, and Train (call the next train). Night mode: dark sky with stars, lit windows, lamp point lights with additive glow sprites, glowing crossing lamps and train headlights.\n\nTechnical: merge static meshes by material into a few dozen draw calls; use a seeded random so the scene is identical on every load; responsive down to phone width; respect prefers-reduced-motion.",
      variants: [
        {
          id: "zcode",
          model: "GLM-5.3 Max",
          agent: "ZCode",
          duration: "60 分 42 秒",
          tokens: "",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "ship-in-bottle",
      title: "瓶中沧海",
      subtitle: "玻璃瓶里的航海微缩世界",
      source: "与「铁道万象」同一篇 linux.do @yuzhi 帖；发帖人标明来自抖音、非原创，原作者未核实。",
      sourceLabel: "linux.do @yuzhi",
      sourceUrl: "https://linux.do/t/topic/2865751",
      workDir: "works/ship-in-bottle",
      thumb: "preview/hero-thumb.webp",
      prompt: "用WebGL(Three.jsr160CDN)创作一个体素微缩场景一-瓶中沧海:一艘多桅帆船在封闭于横卧玻璃瓶内的海洋上航行，输出为可直接在Chrome打开的单个HTML文件。\n瓶与陈设:玻璃瓶身有菲涅尔边缘光与高光，软木塞+红蜡封+颈绳吊牌，搁在木托架上，置于木桌面(旁有旧书、黄铜望远镜)，黄昏房间光氛围。瓶内海洋:体素浪面在GPU上起伏、浪尖泛白沫;水面以下是整体铺满的渐变深水体(无海床)，半透明可透视--水底沉着宝箱(金光)、沉锚、双耳瓶、珊瑚，气泡上升。珊瑚岛上有红白灯塔(旋转光束)、棕榈、暖窗小屋、码头与小艇、宝藏。帆船:三桅方帆+红纹主帆+全套索具，绕岛航行;浮力物理:四点浪高采样驱动升沉/纵摇/横摇，带船艏飞沫与尾迹。空中:六只海鸥盘旋，积云在鸟与桅杆之上，鲸鱼周期性跃身出水，浮标、鱼群、螃蟹点缀\n一切元素严格封闭在瓶内，任何视角不得越出轮廓。交互:拖动环视(闲置自动恢复旋转)、滚轮缩放;按住Space掀起风暴--浪涌飞沫、瓶体在托架上摇晃而瓶内水面保持水平、闪电与乌云;延时摄影倍速(x4/x12/x1/暂停)驱动昼夜流转:太阳月亮移动、黎明正午黄昏子夜四段天色、子夜星空，夜晚灯火热光更浓。\n技术:InstancedMesh体素批渲染+自定义 shader玻璃、水面顶点位移)，目标60FPS。",
      variants: [
        {
          id: "deepseek",
          model: "DeepSeek V4.1 Flash 1017 Max",
          agent: "DeepSeek Harness",
          duration: "54 分 10 秒",
          tokens: "49.8M",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "resin-port",
      title: "集装箱港口",
      subtitle: "封在透明树脂里的集装箱码头",
      source: "luoban25/resin-diorama-collection · resin-port",
      sourceLabel: "GitHub @luoban25",
      sourceUrl: "https://github.com/luoban25/resin-diorama-collection/tree/main/resin-port",
      workDir: "works/resin-port",
      thumb: "preview/hero-thumb.webp",
      prompt: "1.请制作一个「集装箱港口」微缩场景：一块透明树脂展示块里，封存着一座小型码头港口。以第三视角观察整个场景，整体像一件可以自由拖拽、旋转、缩放观看的微缩三维模型，不要多余的界面元素；若需要标题，只在角落安静地写上港口的名字。所有景物都安放在这一整块树脂里，侧面能看见树脂的厚度和被封住的水色。构图紧凑、层次清楚，像一件小巧、精致、可收藏的工业港口标本。\n\n2.场景里应有完整而克制的港口要素：沿岸的码头与护舷，成组堆放的彩色集装箱，至少一座岸桥跨在码头边上，一艘货船停靠在岸桥前方的水面里。集装箱要有大小和颜色的变化，堆叠有高有低，不要排成完全整齐的方阵。岸桥要看得出横梁、支腿和吊具的体量，货船要有甲板、舱盖和上层建筑。码头上可以有少量缆桩、绳缆或灯杆，用来添一点作业痕迹，但不要堆成仓库目录。不要人物，也不要做成渔村或城市夜景。\n\n3.海水与展示块是同一体的透明树脂，近岸更浅更亮，航道处更深更沉。阳光在水底投下光斑，这些光斑应随着水面起伏移动、变形，不能是一张静止贴图。转动模型时，透过侧面看水体应有厚度和轻微折射，水色像被封在块体里，而不是贴在顶面上的一层薄片。短点击水面时，才从落点向外荡开一圈会慢慢平复的涟漪；连续点两下，两圈波要能相遇叠加。用鼠标拖动是为了环绕旋转这件模型，不要把拖转误当成一次点击而突然炸开大浪。松手后，水面还可以再轻轻晃一下再停。货船应随着经过的波纹轻轻起伏、俯仰，波平之后再停稳，不要独自循环点头。\n\n4.整体气质应当冷静、清澈，带一点现代港口的秩序感，像把一座正在作业的泊位封进了树脂标本。请交付一个可直接打开的完整 HTML 文件，让人能围着这件模型慢慢看；着重表现树脂的透明与厚度、集装箱和岸桥的模型感，以及水面与船体对点击的反应。不必沿用任何固定程序或数据格式，实现方式由你决定。",
      variants: [
        {
          id: "deepseek",
          model: "DeepSeek V4.1 Flash 1017 Max",
          agent: "DeepSeek Harness",
          duration: "57 分 37 秒",
          tokens: "76,107,181",
          href: "index.html",
          poster: "preview/hero-stage.webp",
          routeIds: ["resin-port-prompt-v1"]
        }
      ]
    },
    {
      id: "endless-miniature-street",
      title: "无尽微缩街景",
      subtitle: "WebGPU 像素风弯世界街道",
      source: "Tripo 提示词页，标注作者 Dash、模型 GPT-6 Astra。",
      sourceLabel: "Tripo Dash",
      sourceUrl: "https://www.tripo3d.ai/zh/3d-prompts/gpt-6-astra-2096956214680965501",
      workDir: "works/endless-miniature-street",
      thumb: "preview/hero-thumb.webp",
      prompt: "用 three.js WebGPU 为我构建一条无尽的微缩街道：一辆配送自行车驶过一排小店，湿润的沥青路面上有水坑，轮胎碾过时会产生涟漪和水花；轮胎痕迹会逐渐消退，树叶会四处散落，整个世界呈轻微弯曲。采用像素艺术风格，在手机上也能流畅运行。添加 Forge 参数，以便全面调整这个世界。",
      variants: [
        {
          id: "gemini",
          model: "Gemini 4 Neon Extra",
          agent: "Antigravity",
          duration: "43 分钟",
          tokens: "8,023,606",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "minimax-code-m4-max",
          model: "MiniMax-M4 Max",
          agent: "MiniMax Code",
          date: "2026-12-03 22:03 PST",
          dateNote: "2026-12-03 21:09 PST 开工，22:03 PST 交付；子任务（worker 智能体），耗时为首条用户消息至末条助手消息的墙钟时间，未剔除等待。目录接入另计。",
          uniquePoint: "16 种 8 米街区变体预先建好、14 个网格槽位循环复用，128 米一个周期，接缝前后画面连续；涟漪与轮胎痕共用一张 1024×160 的波动方程模拟纹理；像素风靠低分辨率缓冲整数倍放大加色阶量化与有序抖动。",
          duration: "53 分 33 秒",
          durationNote: "首条用户消息至末条助手消息的墙钟时间",
          tokens: "13,873,365",
          tokensNote: "含缓存读取；按会话 messages.jsonl 各次请求 usage 汇总",
          modelNote: "会话记录标识为 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort max",
          href: "works/endless-miniature-street-minimax-code-m4-max/index.html",
          thumb: "works/endless-miniature-street-minimax-code-m4-max/preview/hero-thumb.webp",
          poster: "works/endless-miniature-street-minimax-code-m4-max/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "shiosai-shrine",
      title: "涨潮时分的鸟居",
      subtitle: "透明水块中的潮汐神社岛",
      source: "Tripo 提示词页，标注作者 Vib3Coded、模型 GPT-6 Astra。此为该中文页公开的完整文本；若作者原帖是英文，此或为站点译文，不保证与原文字句完全一致。",
      sourceLabel: "Tripo Vib3Coded",
      sourceUrl: "https://www.tripo3d.ai/zh/3d-prompts/torii-high-tide-interactive-shrine-diorama",
      workDir: "works/shiosai-shrine",
      thumb: "preview/hero-thumb.webp",
      promptProvenance: "来源页公开的完整文本（可能是译文）；作者按页面署名为 Vib3Coded",
      date: "2026-10-13",
      dateNote: "来源页只写 2026年10月13日，未给时刻，故不换算时区",
      modelClaimed: "页面标注 GPT-6 Astra，效果未在本次核实",
      notes: "2026-11-19 已实测：实现见 works/shiosai-shrine。t.co 形式的 Three.js 地址在实现中按跳转目标使用 jsDelivr 的 three@0.160.0。",
      prompt: "构建一个单文件交互式 WebGL 立体微缩景观（一个 index.html，无需构建步骤），使用 import map 从 https://t.co/lj8MfmK18g, 加载 Three.js r160，并从 three/examples/jsm 加载 OrbitControls 和 BufferGeometryUtils（mergeVertices、mergeGeometries）。所有内容均为程序化生成——不使用外部模型或纹理。\n\nCONCEPT\n“涨潮时分的鸟居”：制作一座受严岛启发的迷你日本神社岛，置于一个 10×10 的透明水体方块中，方块边缘为圆角（垂直方向圆角半径约 0.6，顶部边缘圆角半径约 0.26），下方是薄薄的沙色底板，背景为暖色和纸，并带有柔和的地面阴影，阴影随距离渐隐（这样黄昏时较长的阴影不会横跨页面）。\n\n地形（约 400×400 的高度场，裁剪到圆角方块范围内，并添加边界“裙边”，让剖面能够透过水体显示）\n- 使用面向摄像机的局部坐标系（u = 横向，v = 朝向观察者）。\n- 后方是一座森林覆盖的穹顶形山丘（高度约 2.4），山脚为低矮的沙地神社台地，前方则是宽阔、缓缓倾斜的潮滩（从约 -0.06 降至 -0.46），前侧和两侧继续下降至约 -1.0。\n- 两座岩石花岗岩岬角围合海湾，每座岬角上有 1–2 棵倾斜的盆景风格松树（分段树干 + 扁平树冠垫）。\n- 在山坡上设置一块平坦空地，用于放置五重塔。\n- 地形着色器：陡坡使用花岗岩材质（带斑点），水线略上方为更深的湿润带，水线下方为藻类暗色区域；沙地带有湿润线，高水位标记下方是颜色更深的潮间带湿沙；山丘和台地上分布苔藓与草地；冬季朝上的表面覆盖积雪；水下使用程序化动态焦散。每个顶点预计算 CPU 烘焙的水平环境光遮蔽，并根据树冠覆盖进行变暗。\n\n建筑（将所有内容合并为一个顶点着色网格和一个自发光“辉光”网格；编写一个小型 Builder，通过颜色和变换添加方体、圆柱体、球体及自定义几何体，然后使用 mergeGeometries 合并）\n- 湾中沿神社中轴线矗立一座两部式鸟居，高约 1.9：朱红色渐缩主柱，底部套有黑色护套；四条支撑用袖柱，带黑色柱帽，每侧连接两根横梁；还有贯、中央带深色匾额的中柱、岛木，以及带上翘端部的弧形笠木（挤出形状），顶部覆盖黑色层。主柱必须止于岛木内部，不能穿出笠木。\n- 神社架设在潮滩上方：木板平台（带板缝条和深色边梁）由规则排列的木桩支撑，木桩延伸至海床；设置正殿和较小的前殿（白墙、朱红柱与连系梁，正面为障子风格面板 = 薄黑色格栅后方的发光面板）；前方设较低的舞台，配朱红色栏杆；两条带屋顶的朱红色廊道架在木桩上，先向两侧延伸，再折返连接岸边。\n- 屋顶：使用带凹面轮廓和抬高檐角的四坡屋顶生成器（顶面为深色柏树皮棕色，底面为暖木色，浅色搏风板饰边，黑色脊饰）。\n- 山丘空地上设置一座五重塔：石质基座、白墙与朱红色柱子、斗拱层、逐层缩小的外扩屋顶，以及带环饰的青铜相轮。\n- 台地和舞台上放置石灯笼（六边形底座、灯柱、带自发光窗的火室、小型屋顶、宝珠）。\n\nVEGETATION\n- 约 4–5 千个树冠团块（使用带顶点噪声位移和片元凹凸效果的 icosphere InstancedMesh），每棵树聚集 2–4 个团块，根据邻近遮挡计算每实例环境光遮蔽，顶部更明亮。\n- 通过实例属性区分四种树冠：阔叶、樱花、枫树、松树（扁平树冠垫）。樱花树聚集在山丘较低处，并以 5 棵特色树的形式分布在台地上，树干清晰可见；松树主要分布在山顶和岬角。\n- 颜色来自每种树木各自的深色/浅色调色板 uniform，由 JS 在不同季节之间进行混合。\n\n季节（循环 0..4 = 春、夏、秋、冬；通过停靠栏按钮进行动画过渡）\n- 春季：粉色樱花，飘落花瓣。夏季：葱郁绿色，不显示粒子。秋季：红色枫树、橙黄相间的阔叶树，飘落枫叶。冬季：落叶树团块呈近似裸枝的棕色，并缩小约 38%；树冠顶部、屋顶、平台、岩石和地面覆盖积雪；下雪落到水面后立即融化。\n\n水体（逼真，不要做成果冻状）\n- 渲染流程：不透明场景 → 带 DepthTexture 的 MSAA HalfFloat 目标 → 复制到第二个目标，然后使用执行手动深度测试的自定义 ShaderMaterial 绘制水体 → 绘制漂浮粒子 → 使用 ACES 色调映射、sRGB 和细微移轴效果进行最终全屏处理。画布透明叠加在 CSS 背景上。\n- 颜色基于真实厚度：重建每个水体像素后方的深度，使用从用户水体颜色推导出的深层散射色进行 Beer–Lambert 吸收（浅滩水体颜色较浅，深水偏蓝；侧壁增加额外光程，使其呈现出水体体积感）。\n- 屏幕空间折射、菲涅耳天空反射，以及由细微动态细节法线产生的阳光闪光。\n- 屏幕空间反射（针对深度缓冲区进行约 26 步光线步进，移动端减少步数），让鸟居、神社和点亮的灯笼倒映在水中。\n- 涟漪：在 256×256 的 HalfFloat ping-pong 目标上使用 GPU 波动方程，以固定 60 Hz 步进运行；使用陆地区域遮罩纹理，让波浪从岸边反射。光标移动时沿路径注入胶囊形落水扰动；点击时产生水花。\n- 岸边泡沫仅出现在地形接近水位且坡度平缓的位置（悬崖、木桩或鸟居柱周围不出现白色轮廓）；泡沫带宽度根据坡度缩放，并由噪声打散。\n- 潮位：停靠栏切换按钮在涨潮（0）与落潮（-0.55）之间进行动画过渡；水体方块的边缘移动，侧面拉伸；落潮时整片潮滩露出，鸟居立在湿沙上。\n\n粒子（花瓣 / 树叶 / 雪，约 700 个实例化四边形，由 CPU 模拟）\n- 粒子从樱花树冠团块（春季）、落叶树团块（秋季）或天空（冬季）生成；下落时飘动；阵风从岛屿吹向海湾，使其最终落入水中。\n- 落点：落在水面后变为漂浮状态（顶点着色器使用与水体相同的涟漪 + 波浪高度将其抬起），缓慢漂流，受到光标移动推动，并被点击产生的水花吹开；潮位下降时搁浅，潮位上涨时重新漂浮；落在陆地上后停留并渐隐。\n- 形状在片元着色器中绘制：缺口花瓣、五裂枫叶、柔和雪花圆片。针对场景深度执行手动深度测试。\n\nKOI\n- 7 条锦鲤（车削体型 + 分叉扇形尾鳍 + 胸鳍，合并为一体），使用 InstancedMesh，在顶点着色器中实现游动摆动，并为每种类型生成程序化花纹（红白、三色、昭和、黄金、纯橙）。锦鲤会游荡，避开浅水和方块侧壁，并逃离光标与水花。它们在水下渲染，因此会产生折射并带上水体色调。\n\n一天中的时间（滑块，以 11:00 至约 19:10 的时钟显示）\n- 太阳高度、颜色与强度、半球颜色，以及水面的天空反射，会从正午逐渐变化到黄金时刻；临近黄昏时，障子面板和灯笼发出自发光，三盏暖色点光源分别照亮神社、舞台和鸟居。\n\n界面（编辑风格、极简、英文）\n品牌名为“shiosai°”，配有小型鸟居标志；主标题为“A gate that / stands in the sea.”，眉题为“Shrine and tide, in miniature”，竖排说明文字为“A study of tide and seasons”，地点标签为“Shrine Cove · 34°16′ N · 132°19′ E”；设置浮动胶囊形停靠栏（重置、季节循环并显示当前季节名称、High tide / Low tide 切换、Tune、全屏），页脚显示提示、自适应 FPS 和“Season · time”读数；设置玻璃质感面板（季节、一天中的时间、飘落花瓣；水体颜色、潮位、波浪高度、涟漪强度、清晰度、焦散；太阳方位角、移轴效果），以及“How it's made”卡片。使用朱红色强调色，通过 CSS token 支持浅色和深色主题，适配 390 px 宽度（面板变为底部抽屉），遵循 prefers-reduced-motion，支持自适应像素比，并为触控设备提供轻量模式。引导动画：水体填满方块，同时摄像机平滑推进。",
      variants: [
        {
          id: "deepseek",
          model: "DeepSeek V4.1 Flash 1017 Max",
          agent: "DeepSeek Harness",
          duration: "1 小时 59 分 55 秒（有效执行）",
          tokens: "65,513,213（两轮合计，含缓存）",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        }
      ]
    },
    // ── 16 套微缩世界 Diorama（Gemini 4 Neon High / Extra · Antigravity）──
    {
      id: "autumn-treetop-bookstore",
      title: "秋日树顶书店",
      subtitle: "金黄秋树贯穿两层街角书店",
      uniquePoint: "巨大金黄秋树从两层落地玻璃街角书店中央破顶展开，深绿遮阳棚、户外金属楼梯、复古轿车与雨后积水倒影构成暖秋收藏级街角。",
      source: "@歪斯Wise",
      workDir: "works/autumn-treetop-bookstore",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      prompt: "请制作一个精致的「秋日树顶书店」微缩3D场景，以第三人称视角观察整个场景，整体像可以自由拖拽、旋转、缩放观看的收藏级微缩模型。\n\n场景主体：两层街角书店，一层深绿色遮阳棚、落地玻璃窗、书籍展示架，二层通透玻璃阅读空间，摆放书架、桌椅。中央巨大金黄色秋日树木贯穿建筑，树冠从屋顶展开，细小叶片层次丰富。\n\n空间结构与环境细节：正方形城市街区底座，灰色柏油路、斑马线、人行道、路灯、电线杆、交通标志、浅灰复古汽车、自动售货机、自行车、侧面金属楼梯和户外平台，栏杆藤蔓、落叶与雨后积水倒影。\n\n视觉风格与光照：暖金秋日阳光、暖黄室内灯光，墨绿与金黄配色，浅灰背景。\n\n整体采用高精细建模、日式动画三渲二风格，轮廓清晰而柔和，材质干净且具有差异化层次，柔和环境光与细腻阴影。采用三分之四等距视角，略微俯视，主体居中并完整展示所有结构，构图紧凑、层次清晰，呈现精致的收藏级模型质感。不要出现人物、UI、边框、水印和无关装饰。",
      variants: [
        {
          id: "antigravity-neon-high",
          model: "Gemini 4 Neon High",
          agent: "Antigravity",
          date: "2026-12-02 02:12 PST",
          dateNote: "2026-12-01 09:02 PST 开工，2026-12-02 02:12 PST 交付；有效执行已剔除API 网络重试/超时 8.8 分与休眠/人工等待 996.1 分，Token 含浏览器验收子代理 427,307。",
          duration: "25 分 24 秒（有效执行）",
          durationNote: "已剔除休眠等待与 API 异常重试时段",
          tokens: "4,630,799",
          tokensNote: "含缓存读取与子代理用量",
          modelNote: "日志模型标识为 gemini-4-neon-high",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "deepseek-harness-m4-max",
          model: "MiniMax-M4 Max",
          agent: "DeepSeek Harness",
          date: "2026-12-03 17:57 PST",
          dateNote: "2026-12-03 16:47 PST 开工，17:57 PST 交付；有效执行已剔除合盖休眠 15 分 33 秒与 API 异常重试 2 分 29 秒。目录接入另计。",
          uniquePoint: "金黄秋树由 22 个叶团、约 4 万片小叶按六个金色色阶铺开，树干从一层花池穿过二层楼板和屋顶；街角书店带深绿条纹雨棚、二层四面通透的玻璃阅读室与外圈露台，路面有实时镜像的积水倒影。",
          duration: "51 分 41 秒（有效执行）",
          durationNote: "已剔除合盖休眠与 API 异常重试时段",
          tokens: "21,879,501",
          tokensNote: "含缓存读取；按子会话日志每步 usage 汇总",
          modelNote: "会话日志标识为 minimax-cn / Minimax-M4，推理等级 max",
          href: "works/autumn-treetop-bookstore-deepseek-harness-m4-max/index.html",
          thumb: "works/autumn-treetop-bookstore-deepseek-harness-m4-max/preview/hero-thumb.webp",
          poster: "works/autumn-treetop-bookstore-deepseek-harness-m4-max/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "sakura-tram-corner",
      title: "樱花电车街角",
      subtitle: "樱花树冠下的复古电车道口",
      uniquePoint: "深绿奶油白复古电车沿铁轨驶过春日交叉道口，两侧巨型樱花树织成粉色花冠，伴随飘落花瓣、道口栏杆与复古小车。",
      source: "@歪斯Wise",
      workDir: "works/sakura-tram-corner",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      prompt: "请制作一个精致的「樱花电车街角」微缩3D场景，以第三人称视角观察整个场景，整体像可以自由拖拽、旋转、缩放观看的收藏级微缩模型。\n\n场景主体：复古深绿色与奶油白电车沿铁轨穿过街道，明亮车窗可见座椅。两侧巨大樱花树形成粉色花冠。\n\n空间结构与环境细节：正方形街区底座，铁路与道路交叉，道口栏杆、信号灯、站牌、候车设施、浅黄色复古汽车、自行车、花坛、矮墙、电线杆、蓝白小花和飘落花瓣。\n\n视觉风格与光照：粉白樱花、清爽绿色、米白与浅灰，柔和春日阳光，浅灰蓝背景。\n\n整体采用高精细建模、日式动画三渲二风格，轮廓清晰而柔和，材质干净且具有差异化层次，柔和环境光与细腻阴影。采用三分之四等距视角，略微俯视，主体居中并完整展示所有结构，构图紧凑、层次清晰，呈现精致的收藏级模型质感。不要出现人物、UI、边框、水印和无关装饰。",
      variants: [
        {
          id: "antigravity-neon-high",
          model: "Gemini 4 Neon High",
          agent: "Antigravity",
          date: "2026-12-02 02:20 PST",
          dateNote: "2026-12-01 09:02 PST 开工，2026-12-02 02:20 PST 交付；有效执行已剔除API 网络重试/超时 34.4 分与休眠/人工等待 981.4 分。",
          duration: "22 分 08 秒（有效执行）",
          durationNote: "已剔除休眠等待与 API 异常重试时段",
          tokens: "4,764,577",
          tokensNote: "含缓存读取",
          modelNote: "日志模型标识为 gemini-4-neon-high",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "deepseek-harness-m4-max",
          model: "MiniMax-M4 Max",
          agent: "DeepSeek Harness",
          date: "2026-12-03 17:52 PST",
          dateNote: "2026-12-03 16:47 PST 开工，17:52 PST 交付；有效执行已剔除合盖休眠 15 分 33 秒与 API 异常重试 2 分 10 秒。目录接入另计。",
          uniquePoint: "深绿奶油白复古电车带受电弓驶过平交道口，六棵樱花树织成粉色花冠并持续飘落花瓣；道口有栏木、交叉标志和红灯，站牌、候车亭与盲道齐全。",
          duration: "47 分 19 秒（有效执行）",
          durationNote: "已剔除合盖休眠与 API 异常重试时段",
          tokens: "16,343,355",
          tokensNote: "含缓存读取；按子会话日志每步 usage 汇总",
          modelNote: "会话日志标识为 minimax-cn / Minimax-M4，推理等级 max",
          href: "works/sakura-tram-corner-deepseek-harness-m4-max/index.html",
          thumb: "works/sakura-tram-corner-deepseek-harness-m4-max/preview/hero-thumb.webp",
          poster: "works/sakura-tram-corner-deepseek-harness-m4-max/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "cloud-airship-greenhouse",
      title: "云端飞艇温室",
      subtitle: "漂浮云海中的蒸汽朋克穹顶温室",
      uniquePoint: "浅绿色玻璃穹顶植物温室坐落于悬浮飞艇甲板中央，左侧红白气囊以绳索支架相连，配黄铜齿轮、蒸汽管线与环绕云朵。",
      source: "@歪斯Wise",
      workDir: "works/cloud-airship-greenhouse",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      prompt: "请制作一个精致的「云端飞艇温室」微缩3D场景，以第三人称视角观察整个场景，整体像可以自由拖拽、旋转、缩放观看的收藏级微缩模型。\n\n场景主体：漂浮云层中的复古蒸汽朋克飞艇，中央大型浅绿色透明玻璃穹顶温室，内部多层植物、盆栽、树木、花卉与休息空间。\n\n空间结构与环境细节：环形观景平台、金属栏杆、楼梯、照明；左侧红白条纹飞艇气囊，以绳索和支架连接甲板；黄铜齿轮、蒸汽管道、仪表、烟囱，底部金属骨架、铆钉、悬挂链条，周围柔软云朵。\n\n视觉风格与光照：薄荷绿、奶油白、黄铜与暖金色，温室暖灯，柔和天空光，浅米灰背景。\n\n整体采用高精细建模、日式动画三渲二风格，轮廓清晰而柔和，材质干净且具有差异化层次，柔和环境光与细腻阴影。采用三分之四等距视角，略微俯视，主体居中并完整展示所有结构，构图紧凑、层次清晰，呈现精致的收藏级模型质感。不要出现人物、UI、边框、水印和无关装饰。",
      variants: [
        {
          id: "antigravity-neon-high",
          model: "Gemini 4 Neon High",
          agent: "Antigravity",
          date: "2026-12-02 02:24 PST",
          dateNote: "2026-12-01 09:02 PST 开工，2026-12-02 02:24 PST 交付；有效执行已剔除API 网络重试/超时 34.8 分与休眠/人工等待 981.1 分，Token 含浏览器验收子代理 98,474。",
          duration: "26 分 16 秒（有效执行）",
          durationNote: "已剔除休眠等待与 API 异常重试时段",
          tokens: "5,750,618",
          tokensNote: "含缓存读取与子代理用量",
          modelNote: "日志模型标识为 gemini-4-neon-high",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "deepseek-harness-m4-max",
          model: "MiniMax-M4 Max",
          agent: "DeepSeek Harness",
          date: "2026-12-03 18:14 PST",
          dateNote: "2026-12-03 16:47 PST 开工，18:14 PST 交付；有效执行已剔除合盖休眠 15 分 33 秒、API 异常重试 1 分 45 秒与失败后等待续跑 2 分 02 秒。目录接入另计。",
          uniquePoint: "浅绿玻璃穹顶温室坐落在蒸汽朋克飞艇甲板中央，左侧红白条纹气囊以绳网和吊舱相连，船首有啮合齿轮组、锅炉和冒蒸汽的烟囱，船底悬垂链条与吊灯。",
          duration: "66 分 54 秒（有效执行）",
          durationNote: "已剔除合盖休眠、API 异常重试与失败后等待续跑时段",
          tokens: "21,233,903",
          tokensNote: "含缓存读取；按子会话日志每步 usage 汇总",
          modelNote: "会话日志标识为 minimax-cn / Minimax-M4，推理等级 max",
          href: "works/cloud-airship-greenhouse-deepseek-harness-m4-max/index.html",
          thumb: "works/cloud-airship-greenhouse-deepseek-harness-m4-max/preview/hero-thumb.webp",
          poster: "works/cloud-airship-greenhouse-deepseek-harness-m4-max/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "deep-sea-dome-base",
      title: "深海玻璃穹顶基地",
      subtitle: "透明深海水块中的圆形玻璃研究站",
      uniquePoint: "深海海床中央的圆形透明玻璃研究站透出暖黄实验室与生活区，水体内环绕荧光珊瑚、水母、鱼群、黄色作业机器人与水下光束。",
      source: "@歪斯Wise",
      workDir: "works/deep-sea-dome-base",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      prompt: "请制作一个精致的「深海玻璃穹顶基地」微缩3D场景，以第三人称视角观察整个场景，整体像可以自由拖拽、旋转、缩放观看的收藏级微缩模型。\n\n场景主体：深海中央圆形透明玻璃研究站，金属骨架支撑，内部生活空间、实验室、控制台、桌椅和植物。\n\n空间结构与环境细节：深色正方形海床底座，透明水面边界，金属支撑、水下通道、黄色作业机器人、粉青紫珊瑚、海草、岩石、半透明水母、鱼群和气泡。水体有折射、波纹及水下光束。\n\n视觉风格与光照：深海蓝与荧光粉、青绿、紫色，内部暖黄灯光，深藏蓝背景。\n\n整体采用高精细建模、日式动画三渲二风格，轮廓清晰而柔和，材质干净且具有差异化层次，柔和环境光与细腻阴影。采用三分之四等距视角，略微俯视，主体居中并完整展示所有结构，构图紧凑、层次清晰，呈现精致的收藏级模型质感。不要出现人物、UI、边框、水印和无关装饰。",
      variants: [
        {
          id: "antigravity-neon-high",
          model: "Gemini 4 Neon High",
          agent: "Antigravity",
          date: "2026-12-02 02:21 PST",
          dateNote: "2026-12-01 09:02 PST 开工，2026-12-02 02:21 PST 交付；有效执行已剔除API 网络重试/超时 35.0 分与休眠/人工等待 980.4 分。",
          duration: "24 分 05 秒（有效执行）",
          durationNote: "已剔除休眠等待与 API 异常重试时段",
          tokens: "6,043,673",
          tokensNote: "含缓存读取",
          modelNote: "日志模型标识为 gemini-4-neon-high",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "deepseek-harness-m4-max",
          model: "MiniMax-M4 Max",
          agent: "DeepSeek Harness",
          date: "2026-12-03 18:10 PST",
          dateNote: "2026-12-03 16:47 PST 开工，18:10 PST 交付；有效执行已剔除合盖休眠 15 分 33 秒、API 异常重试 2 分 59 秒与失败后等待续跑 2 分 01 秒。目录接入另计。",
          uniquePoint: "深色海床上的透明水块里，圆形玻璃穹顶研究站由 16 根经线肋和 8 组支腿支撑，舱内三联屏控制台与实验室透出暖光；水体内有焦散光束、8 只水母、4 群鱼和黄色履带机器人。",
          duration: "61 分 42 秒（有效执行）",
          durationNote: "已剔除合盖休眠、API 异常重试与失败后等待续跑时段",
          tokens: "31,962,037",
          tokensNote: "含缓存读取；按子会话日志每步 usage 汇总",
          modelNote: "会话日志标识为 minimax-cn / Minimax-M4，推理等级 max",
          href: "works/deep-sea-dome-base-deepseek-harness-m4-max/index.html",
          thumb: "works/deep-sea-dome-base-deepseek-harness-m4-max/preview/hero-thumb.webp",
          poster: "works/deep-sea-dome-base-deepseek-harness-m4-max/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "rainy-night-konbini",
      title: "雨夜24小时便利店",
      subtitle: "高架桥下的雨夜暖光便利店",
      uniquePoint: "斜跨上方的混凝土高架公路与下方明亮的绿白招牌便利店构成纵深冷暖反差，湿润路面与积水清晰倒映店灯与雨滴涟漪。",
      source: "@歪斯Wise",
      workDir: "works/rainy-night-konbini",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      prompt: "请制作一个精致的「雨夜24小时便利店」微缩3D场景，以第三人称视角观察整个场景，整体像可以自由拖拽、旋转、缩放观看的收藏级微缩模型。\n\n场景主体：现代便利店，透明玻璃幕墙，绿白招牌，内部商品货架、冰柜、收银台、微波炉与明亮顶灯。\n\n空间结构与环境细节：上方斜向横跨混凝土高架公路，护栏、车道标线、路灯、交通标识和车辆；下方浅灰面包车、售货机、电话亭、红色邮筒、电线杆。正方形道路底座，雨滴与积水反射灯光。\n\n视觉风格与光照：深蓝夜景与暖白店灯形成冷暖对比，湿润柏油、玻璃和金属，深蓝背景。\n\n整体采用高精细建模、日式动画三渲二风格，轮廓清晰而柔和，材质干净且具有差异化层次，柔和环境光与细腻阴影。采用三分之四等距视角，略微俯视，主体居中并完整展示所有结构，构图紧凑、层次清晰，呈现精致的收藏级模型质感。不要出现人物、UI、边框、水印和无关装饰。",
      variants: [
        {
          id: "antigravity-neon-extra",
          model: "Gemini 4 Neon Extra",
          agent: "Antigravity",
          date: "2026-12-02 00:58 PST",
          dateNote: "2026-12-01 09:40 PST 开工，2026-12-02 00:58 PST 交付；有效执行已剔除API 网络重试/超时 31.8 分与休眠/人工等待 858.8 分，中断后仅以「继续」续跑收尾。",
          duration: "28 分 02 秒（有效执行）",
          durationNote: "已剔除休眠等待与 API 异常重试时段",
          tokens: "7,144,261",
          tokensNote: "含缓存读取",
          modelNote: "日志模型标识为 gemini-4-neon-xhigh",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "minimax-code-m4-high",
          model: "MiniMax-M4 High",
          agent: "MiniMax Code",
          date: "2026-12-03 19:00 PST",
          dateNote: "2026-12-03 18:23 PST 开工，19:00 PST 交付；独立会话，耗时为首条用户消息至末条助手消息的墙钟时间，未剔除等待。目录接入另计。",
          uniquePoint: "湿润路面用平面镜像实时反射店灯与霓虹，再叠泛光与法线/深度描边，冷蓝夜色与暖白店灯形成强烈对比；雨丝与积水涟漪持续流动。",
          duration: "37 分 17 秒",
          durationNote: "首条用户消息至末条助手消息的墙钟时间",
          tokens: "9,122,199",
          tokensNote: "含缓存读取；按会话 messages.jsonl 各次请求 usage 汇总",
          modelNote: "会话记录标识为 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort high",
          href: "works/rainy-night-konbini-minimax-code-m4-high/index.html",
          thumb: "works/rainy-night-konbini-minimax-code-m4-high/preview/hero-thumb.webp",
          poster: "works/rainy-night-konbini-minimax-code-m4-high/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "island-lighthouse",
      title: "海岛灯塔",
      subtitle: "透明海水块中的红白灯塔礁石岛",
      uniquePoint: "红白圆柱灯塔与蓝绿圆顶建筑、橙瓦冒烟木屋错落于礁石小岛，前方木码头停泊白帆船，透明海水剖面清晰展现水下沙石与珊瑚。",
      source: "@歪斯Wise",
      workDir: "works/island-lighthouse",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      prompt: "请制作一个精致的「海岛灯塔」微缩3D场景，以第三人称视角观察整个场景，整体像可以自由拖拽、旋转、缩放观看的收藏级微缩模型。\n\n场景主体：红白圆柱灯塔，顶部红色灯室、玻璃窗和护栏；左侧蓝绿色圆顶建筑，右侧橙红瓦顶木屋、阳台和冒烟烟囱。\n\n空间结构与环境细节：岩石岛屿位于正方形透明海水底座中央，前方木码头、白帆船、浮标、木桶、渔网、路灯、树木；水下可见沙石、海草、珊瑚与岩石。\n\n视觉风格与光照：蓝绿色海水、暖橙建筑、柔和日光与暖色窗灯，浅灰粉背景。\n\n整体采用高精细建模、日式动画三渲二风格，轮廓清晰而柔和，材质干净且具有差异化层次，柔和环境光与细腻阴影。采用三分之四等距视角，略微俯视，主体居中并完整展示所有结构，构图紧凑、层次清晰，呈现精致的收藏级模型质感。不要出现人物、UI、边框、水印和无关装饰。",
      variants: [
        {
          id: "antigravity-neon-extra",
          model: "Gemini 4 Neon Extra",
          agent: "Antigravity",
          date: "2026-12-01 18:35 PST",
          dateNote: "2026-12-01 09:40 PST 开工，2026-12-01 18:35 PST 交付；有效执行已剔除休眠/人工等待 505.1 分，Token 含浏览器验收子代理 47,496。",
          duration: "29 分 55 秒（有效执行）",
          durationNote: "已剔除休眠等待与 API 异常重试时段",
          tokens: "6,349,029",
          tokensNote: "含缓存读取与子代理用量",
          modelNote: "日志模型标识为 gemini-4-neon-xhigh",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "minimax-code-m4-high",
          model: "MiniMax-M4 High",
          agent: "MiniMax Code",
          date: "2026-12-03 18:41 PST",
          dateNote: "2026-12-03 18:23 PST 开工，18:41 PST 交付；独立会话，耗时为首条用户消息至末条助手消息的墙钟时间，未剔除等待。目录接入另计。",
          uniquePoint: "透明海水块把水上街景与水下珊瑚海草做成上下两个可看的层次，木屋烟囱持续冒烟；三渲二色阶加描边，阴影柔和。",
          duration: "18 分 30 秒",
          durationNote: "首条用户消息至末条助手消息的墙钟时间",
          tokens: "4,680,821",
          tokensNote: "含缓存读取；按会话 messages.jsonl 各次请求 usage 汇总",
          modelNote: "会话记录标识为 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort high",
          href: "works/island-lighthouse-minimax-code-m4-high/index.html",
          thumb: "works/island-lighthouse-minimax-code-m4-high/preview/hero-thumb.webp",
          poster: "works/island-lighthouse-minimax-code-m4-high/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "amalfi-in-suitcase",
      title: "行李箱里的阿马尔菲小镇",
      subtitle: "敞开复古皮革行李箱里的地中海海岸",
      uniquePoint: "棕色复古皮革旅行箱敞开为立体画框，箱内沿坡错落奶油白陶瓦小屋、彩色沙滩伞海湾、条纹冰淇淋店与柠檬树。",
      source: "@歪斯Wise",
      workDir: "works/amalfi-in-suitcase",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      prompt: "请制作一个精致的「行李箱里的阿马尔菲小镇」微缩3D场景，以第三人称视角观察整个场景，整体像可以自由拖拽、旋转、缩放观看的收藏级微缩模型。\n\n场景主体：打开的棕色复古皮革旅行箱，金属包角、黄铜锁扣、提手、缝线与旅行贴纸；箱盖作为背景框架。\n\n空间结构与环境细节：箱内白色、奶油色建筑沿坡地错落，橙红陶瓦、绿色百叶窗、阳台和花卉；前方沙滩、彩色遮阳伞、躺椅、蓝色海湾与木船；右侧冰淇淋店、条纹遮阳棚、浅蓝复古汽车、柠檬树。\n\n视觉风格与光照：地中海蓝、奶油白、陶土橙、柠檬黄，温暖午后阳光，浅米灰背景。\n\n整体采用高精细建模、日式动画三渲二风格，轮廓清晰而柔和，材质干净且具有差异化层次，柔和环境光与细腻阴影。采用三分之四等距视角，略微俯视，主体居中并完整展示所有结构，构图紧凑、层次清晰，呈现精致的收藏级模型质感。不要出现人物、UI、边框、水印和无关装饰。",
      variants: [
        {
          id: "antigravity-neon-extra",
          model: "Gemini 4 Neon Extra",
          agent: "Antigravity",
          date: "2026-12-01 18:32 PST",
          dateNote: "2026-12-01 09:40 PST 开工，2026-12-01 18:32 PST 交付；有效执行已剔除API 网络重试/超时 0.4 分与休眠/人工等待 505.3 分。",
          duration: "26 分 12 秒（有效执行）",
          durationNote: "已剔除休眠等待与 API 异常重试时段",
          tokens: "4,148,305",
          tokensNote: "含缓存读取",
          modelNote: "日志模型标识为 gemini-4-neon-xhigh",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "minimax-code-m4-high",
          model: "MiniMax-M4 High",
          agent: "MiniMax Code",
          date: "2026-12-03 19:35 PST",
          dateNote: "2026-12-03 19:10 PST 开工，19:35 PST 交付；独立会话，耗时为首条用户消息至末条助手消息的墙钟时间，未剔除等待。目录接入另计。",
          uniquePoint: "旅行箱本身成为立体画框，箱盖做背景，箱内是一整座地中海海岸小镇；toon 材质加深度/法线描边与柔和阴影。",
          duration: "25 分 06 秒",
          durationNote: "首条用户消息至末条助手消息的墙钟时间",
          tokens: "8,222,270",
          tokensNote: "含缓存读取；按会话 messages.jsonl 各次请求 usage 汇总",
          modelNote: "会话记录标识为 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort high",
          href: "works/amalfi-in-suitcase-minimax-code-m4-high/index.html",
          thumb: "works/amalfi-in-suitcase-minimax-code-m4-high/preview/hero-thumb.webp",
          poster: "works/amalfi-in-suitcase-minimax-code-m4-high/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "cloud-railway-bridge",
      title: "云端铁路大桥",
      subtitle: "云雾与瀑布间的三拱石砖蒸汽铁路桥",
      uniquePoint: "三孔巨型灰褐石砖拱桥横跨两座针叶林岩山，黑红蒸汽机车喷吐白烟牵引绿皮车厢驶过，左山飞瀑直落底部云海。",
      source: "@歪斯Wise",
      workDir: "works/cloud-railway-bridge",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      prompt: "请制作一个精致的「云端铁路大桥」微缩3D场景，以第三人称视角观察整个场景，整体像可以自由拖拽、旋转、缩放观看的收藏级微缩模型。\n\n场景主体：三个巨大圆拱洞的灰褐石砖铁路桥连接两座岩石山体，黑红蒸汽机车牵引绿色车厢，烟囱升起白色蒸汽。\n\n空间结构与环境细节：桥面轨道与枕木，厚重桥墩；左侧山体垂直瀑布，右侧铁路值班室、暖色窗户、深色屋顶，针叶树、信号灯、道岔、标牌、电线，底部柔软云雾。\n\n视觉风格与光照：石灰色、森林绿、铁路红黑与暖金色，柔和日落，蓝色至浅杏色渐变背景。\n\n整体采用高精细建模、日式动画三渲二风格，轮廓清晰而柔和，材质干净且具有差异化层次，柔和环境光与细腻阴影。采用三分之四等距视角，略微俯视，主体居中并完整展示所有结构，构图紧凑、层次清晰，呈现精致的收藏级模型质感。不要出现人物、UI、边框、水印和无关装饰。",
      variants: [
        {
          id: "antigravity-neon-extra",
          model: "Gemini 4 Neon Extra",
          agent: "Antigravity",
          date: "2026-12-01 18:39 PST",
          dateNote: "2026-12-01 09:40 PST 开工，2026-12-01 18:39 PST 交付；有效执行已剔除API 网络重试/超时 2.0 分与休眠/人工等待 505.9 分。",
          duration: "31 分 28 秒（有效执行）",
          durationNote: "已剔除休眠等待与 API 异常重试时段",
          tokens: "6,473,428",
          tokensNote: "含缓存读取",
          modelNote: "日志模型标识为 gemini-4-neon-xhigh",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "minimax-code-m4-high",
          model: "MiniMax-M4 High",
          agent: "MiniMax Code",
          date: "2026-12-03 19:35 PST",
          dateNote: "2026-12-03 19:10 PST 开工，19:35 PST 交付；独立会话，耗时为首条用户消息至末条助手消息的墙钟时间，未剔除等待。目录接入另计。",
          uniquePoint: "三孔石砖拱桥横跨两座岩山，蒸汽机车拖着绿皮车厢穿过，瀑布落入云海；日落色调从蓝到浅杏渐变。",
          duration: "25 分 02 秒",
          durationNote: "首条用户消息至末条助手消息的墙钟时间",
          tokens: "5,557,428",
          tokensNote: "含缓存读取；按会话 messages.jsonl 各次请求 usage 汇总",
          modelNote: "会话记录标识为 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort high",
          href: "works/cloud-railway-bridge-minimax-code-m4-high/index.html",
          thumb: "works/cloud-railway-bridge-minimax-code-m4-high/preview/hero-thumb.webp",
          poster: "works/cloud-railway-bridge-minimax-code-m4-high/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "giant-treehouse",
      title: "巨树树屋",
      subtitle: "多层剖切古树内部生活空间",
      uniquePoint: "巨大古树树干剖切出三层暖光卧室、客厅与厨房空间，外围以蜿蜒木梯、护栏阳台与吊桥连通树侧鸟屋与茂密树冠。",
      source: "@歪斯Wise",
      workDir: "works/giant-treehouse",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      prompt: "请制作一个精致的「巨树树屋」微缩3D场景，以第三人称视角观察整个场景，整体像可以自由拖拽、旋转、缩放观看的收藏级微缩模型。\n\n场景主体：巨大古树内部剖切成多层生活空间，上层卧室与书架，中层客厅和工作空间，底层厨房与储物区。\n\n空间结构与环境细节：木质平台、护栏、阳台、蜿蜒楼梯、吊桥连接侧面鸟屋；树冠茂密，树根周围草地、苔藓、石头、蘑菇、花卉，藤蔓、灯串和暖色光点。\n\n视觉风格与光照：深浅绿色树叶、细腻树皮与木材，暖金室内灯光，蓝绿色背景。\n\n整体采用高精细建模、日式动画三渲二风格，轮廓清晰而柔和，材质干净且具有差异化层次，柔和环境光与细腻阴影。采用三分之四等距视角，略微俯视，主体居中并完整展示所有结构，构图紧凑、层次清晰，呈现精致的收藏级模型质感。不要出现人物、UI、边框、水印和无关装饰。",
      variants: [
        {
          id: "antigravity-neon-extra",
          model: "Gemini 4 Neon Extra",
          agent: "Antigravity",
          date: "2026-12-02 01:11 PST",
          dateNote: "2026-12-01 18:27 PST 开工，2026-12-02 01:11 PST 交付；有效执行已剔除API 网络重试/超时 7.5 分与休眠/人工等待 361.5 分，含续跑触发的第二轮精修，Token 含浏览器验收子代理 32,958。",
          duration: "35 分 08 秒（有效执行）",
          durationNote: "已剔除休眠等待与 API 异常重试时段",
          tokens: "11,736,796",
          tokensNote: "含缓存读取与子代理用量",
          modelNote: "日志模型标识为 gemini-4-neon-xhigh",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "minimax-code-m4-max",
          model: "MiniMax-M4 Max",
          agent: "MiniMax Code",
          date: "2026-12-03 20:36 PST",
          dateNote: "2026-12-03 19:53 PST 开工，20:36 PST 交付；子任务（worker 智能体），耗时为首条用户消息至末条助手消息的墙钟时间，未剔除等待。目录接入另计。",
          uniquePoint: "树干剖面里三层暖光房间与螺旋楼梯一眼可读，树冠按真实顶点自动取景，横屏竖屏都完整入画。",
          duration: "43 分 23 秒",
          durationNote: "首条用户消息至末条助手消息的墙钟时间",
          tokens: "4,921,784",
          tokensNote: "含缓存读取；按会话 messages.jsonl 各次请求 usage 汇总",
          modelNote: "会话记录标识为 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort max",
          href: "works/giant-treehouse-minimax-code-m4-max/index.html",
          thumb: "works/giant-treehouse-minimax-code-m4-max/preview/hero-thumb.webp",
          poster: "works/giant-treehouse-minimax-code-m4-max/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "open-magic-book",
      title: "打开的魔法书",
      subtitle: "展开古书页上的树屋、灯塔与瀑布河",
      uniquePoint: "厚重展开的古书页化作奇幻地貌，左页古树树屋与右页蓝顶石灯塔由中央木桥相连，蓝绿河流自书脊中缝倾泻成瀑布。",
      source: "@歪斯Wise",
      workDir: "works/open-magic-book",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      prompt: "请制作一个精致的「打开的魔法书」微缩3D场景，以第三人称视角观察整个场景，整体像可以自由拖拽、旋转、缩放观看的收藏级微缩模型。\n\n场景主体：厚重古书展开，书脊、封面、书页层次清晰；左侧古树树屋，右侧灰石圆柱灯塔、蓝色尖顶和观景平台。\n\n空间结构与环境细节：中央木桥连接两侧，蓝绿色河流从书页中央流出形成瀑布，岩石、花草、石子路、飞鸟、飘动纸片与红色书签。\n\n视觉风格与光照：纸张、木材、石材与透明水体，暖金灯光与深蓝背景对比。\n\n整体采用高精细建模、日式动画三渲二风格，轮廓清晰而柔和，材质干净且具有差异化层次，柔和环境光与细腻阴影。采用三分之四等距视角，略微俯视，主体居中并完整展示所有结构，构图紧凑、层次清晰，呈现精致的收藏级模型质感。不要出现人物、UI、边框、水印和无关装饰。",
      variants: [
        {
          id: "antigravity-neon-extra",
          model: "Gemini 4 Neon Extra",
          agent: "Antigravity",
          date: "2026-12-02 18:24 PST",
          dateNote: "2026-12-01 18:27 PST 开工，2026-12-02 18:24 PST 交付；有效执行已剔除API 网络重试/超时 6.5 分与休眠/人工等待 1404.3 分，中断后仅以「继续」续跑收尾。",
          duration: "26 分 24 秒（有效执行）",
          durationNote: "已剔除休眠等待与 API 异常重试时段",
          tokens: "5,540,947",
          tokensNote: "含缓存读取",
          modelNote: "日志模型标识为 gemini-4-neon-xhigh",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "minimax-code-m4-max",
          model: "MiniMax-M4 Max",
          agent: "MiniMax Code",
          date: "2026-12-03 20:33 PST",
          dateNote: "2026-12-03 19:53 PST 开工，20:33 PST 交付；子任务（worker 智能体），耗时为首条用户消息至末条助手消息的墙钟时间，未剔除等待。目录接入另计。",
          uniquePoint: "书页就是地形：河流自订口流出成瀑布，纸片与飞鸟在书页上空飘动；暖金灯光与深蓝背景对比。",
          duration: "40 分 25 秒",
          durationNote: "首条用户消息至末条助手消息的墙钟时间",
          tokens: "4,095,572",
          tokensNote: "含缓存读取；按会话 messages.jsonl 各次请求 usage 汇总",
          modelNote: "会话记录标识为 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort max",
          href: "works/open-magic-book-minimax-code-m4-max/index.html",
          thumb: "works/open-magic-book-minimax-code-m4-max/preview/hero-thumb.webp",
          poster: "works/open-magic-book-minimax-code-m4-max/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "polar-iceberg-station",
      title: "极地冰山科研站",
      subtitle: "极光下的冰山上下剖面科研营地",
      uniquePoint: "半透明冰山展现雪地科研站、橙色帐篷、红色越野车与水下蓝冰洞穴双层结构，水下有鲸鱼鱼群游弋，天际浮现青紫极光。",
      source: "@歪斯Wise",
      workDir: "works/polar-iceberg-station",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      prompt: "请制作一个精致的「极地冰山科研站」微缩3D场景，以第三人称视角观察整个场景，整体像可以自由拖拽、旋转、缩放观看的收藏级微缩模型。\n\n场景主体：漂浮冰山顶部白色雪地、科研站、橙色帐篷、红色越野车，科研站有明亮窗户、楼梯、天线。\n\n空间结构与环境细节：冰山上下剖面，半透明浅蓝冰晶、裂纹、气泡和水下洞穴，海洋生物、鲸鱼、鱼群；营地有储物箱、探照灯和旗帜，天空绿色紫色极光。\n\n视觉风格与光照：冰晶蓝、雪白、极光青绿与暖橙室内灯，深藏蓝背景。\n\n整体采用高精细建模、日式动画三渲二风格，轮廓清晰而柔和，材质干净且具有差异化层次，柔和环境光与细腻阴影。采用三分之四等距视角，略微俯视，主体居中并完整展示所有结构，构图紧凑、层次清晰，呈现精致的收藏级模型质感。不要出现人物、UI、边框、水印和无关装饰。",
      variants: [
        {
          id: "antigravity-neon-extra",
          model: "Gemini 4 Neon Extra",
          agent: "Antigravity",
          date: "2026-12-02 01:12 PST",
          dateNote: "2026-12-01 18:27 PST 开工，2026-12-02 01:12 PST 交付；有效执行已剔除API 网络重试/超时 8.6 分与休眠/人工等待 360.9 分，含续跑触发的第二轮精修。",
          duration: "35 分 00 秒（有效执行）",
          durationNote: "已剔除休眠等待与 API 异常重试时段",
          tokens: "7,713,479",
          tokensNote: "含缓存读取",
          modelNote: "日志模型标识为 gemini-4-neon-xhigh",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "minimax-code-m4-max",
          model: "MiniMax-M4 Max",
          agent: "MiniMax Code",
          date: "2026-12-03 20:41 PST",
          dateNote: "2026-12-03 19:53 PST 开工，20:41 PST 交付；子任务（worker 智能体），耗时为首条用户消息至末条助手消息的墙钟时间，未剔除等待。目录接入另计。",
          uniquePoint: "同一块冰山同时呈现雪顶营地与水下蓝冰洞穴两层世界，鲸鱼在剖面水体内游弋，极光始终挂在画面上部。",
          duration: "48 分 01 秒",
          durationNote: "首条用户消息至末条助手消息的墙钟时间",
          tokens: "7,447,711",
          tokensNote: "含缓存读取；按会话 messages.jsonl 各次请求 usage 汇总",
          modelNote: "会话记录标识为 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort max",
          href: "works/polar-iceberg-station-minimax-code-m4-max/index.html",
          thumb: "works/polar-iceberg-station-minimax-code-m4-max/preview/hero-thumb.webp",
          poster: "works/polar-iceberg-station-minimax-code-m4-max/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "mountain-city-block",
      title: "立体山城街区",
      subtitle: "陡坡叠加住宅、茶馆与剖面轨道站台",
      uniquePoint: "三四层山城混合建筑沿混凝土陡坡层叠而上，串联顶层民居阳台、中层茶馆梯道与底层开放剖面轨道站台及彩色城市管线。",
      source: "@歪斯Wise",
      workDir: "works/mountain-city-block",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      prompt: "请制作一个精致的「立体山城街区」微缩3D场景，以第三人称视角观察整个场景，整体像可以自由拖拽、旋转、缩放观看的收藏级微缩模型。\n\n场景主体：三至四层城市混合建筑，沿陡峭混凝土山坡搭建，上层住宅和商业空间，中层茶馆和街道，下层开放剖面的轨道交通站台。\n\n空间结构与环境细节：住宅阳台、窗户、空调外机、晾晒设施；室外楼梯、栏杆、绿植、招牌、路灯；底部站台、轨道、钢结构和红黄蓝城市管线。\n\n视觉风格与光照：灰混凝土、红棕砖墙、白色装饰、暖黄室内灯与冷色环境光，深蓝背景。\n\n整体采用高精细建模、日式动画三渲二风格，轮廓清晰而柔和，材质干净且具有差异化层次，柔和环境光与细腻阴影。采用三分之四等距视角，略微俯视，主体居中并完整展示所有结构，构图紧凑、层次清晰，呈现精致的收藏级模型质感。不要出现人物、UI、边框、水印和无关装饰。",
      variants: [
        {
          id: "antigravity-neon-extra",
          model: "Gemini 4 Neon Extra",
          agent: "Antigravity",
          date: "2026-12-02 01:15 PST",
          dateNote: "2026-12-01 18:27 PST 开工，2026-12-02 01:15 PST 交付；有效执行已剔除API 网络重试/超时 7.6 分与休眠/人工等待 361.6 分，含续跑触发的第二轮精修。",
          duration: "38 分 27 秒（有效执行）",
          durationNote: "已剔除休眠等待与 API 异常重试时段",
          tokens: "8,810,117",
          tokensNote: "含缓存读取",
          modelNote: "日志模型标识为 gemini-4-neon-xhigh",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "minimax-code-m4-max",
          model: "MiniMax-M4 Max",
          agent: "MiniMax Code",
          date: "2026-12-03 20:40 PST",
          dateNote: "2026-12-03 19:53 PST 开工，20:40 PST 交付；子任务（worker 智能体），耗时为首条用户消息至末条助手消息的墙钟时间，未剔除等待。目录接入另计。",
          uniquePoint: "从顶层民居阳台一路走到中层茶馆梯道，再下到底层剖面站台与彩色管线，竖向层次分明；暖黄窗灯带柔和辉光。",
          duration: "47 分 39 秒",
          durationNote: "首条用户消息至末条助手消息的墙钟时间",
          tokens: "10,329,356",
          tokensNote: "含缓存读取；按会话 messages.jsonl 各次请求 usage 汇总",
          modelNote: "会话记录标识为 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort max",
          href: "works/mountain-city-block-minimax-code-m4-max/index.html",
          thumb: "works/mountain-city-block-minimax-code-m4-max/preview/hero-thumb.webp",
          poster: "works/mountain-city-block-minimax-code-m4-max/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "clocktower-tram-station",
      title: "复古钟楼电车站",
      subtitle: "绿尖塔钟楼与弯轨复古电车街角",
      uniquePoint: "米石红砖欧式方形钟楼与绿色尖塔俯瞰弯轨街角，绿白复古电车绕过红白遮阳棚咖啡馆、绿电话亭与露天花盆座区。",
      source: "@歪斯Wise",
      workDir: "works/clocktower-tram-station",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      prompt: "请制作一个精致的「复古钟楼电车站」微缩3D场景，以第三人称视角观察整个场景，整体像可以自由拖拽、旋转、缩放观看的收藏级微缩模型。\n\n场景主体：欧洲街角高耸方形钟楼，米色石材与红棕砖墙，大型圆形钟面，绿色尖塔和四角小塔楼。\n\n空间结构与环境细节：底部两层商业建筑、橙红瓦顶、咖啡馆、红白遮阳棚；绿色奶油白复古电车沿弯曲轨道驶过，路灯、绿色电话亭、咖啡桌、花盆和栏杆，正方形街区底座。\n\n视觉风格与光照：砖红、森林绿、奶油白与暖金光线，灰粉背景。\n\n整体采用高精细建模、日式动画三渲二风格，轮廓清晰而柔和，材质干净且具有差异化层次，柔和环境光与细腻阴影。采用三分之四等距视角，略微俯视，主体居中并完整展示所有结构，构图紧凑、层次清晰，呈现精致的收藏级模型质感。不要出现人物、UI、边框、水印和无关装饰。",
      variants: [
        {
          id: "antigravity-neon-extra",
          model: "Gemini 4 Neon Extra",
          agent: "Antigravity",
          date: "2026-12-02 19:04 PST",
          dateNote: "2026-12-02 18:38 PST 开工，2026-12-02 19:04 PST 交付；Token 含浏览器验收子代理 46,809。",
          duration: "25 分 34 秒",
          tokens: "5,848,275",
          tokensNote: "含缓存读取与子代理用量",
          modelNote: "日志模型标识为 gemini-4-neon-xhigh",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "minimax-code-m4-max",
          model: "MiniMax-M4 Max",
          agent: "MiniMax Code",
          date: "2026-12-03 21:44 PST",
          dateNote: "2026-12-03 21:07 PST 开工，21:44 PST 交付；子任务（worker 智能体），耗时为首条用户消息至末条助手消息的墙钟时间，未剔除等待。目录接入另计。",
          uniquePoint: "四面圆钟的方形钟楼带绿色尖塔与四角小塔楼，绿奶油白电车沿弯轨循环驶过红白遮阳棚咖啡馆；鹅卵石路面与轨道清晰可辨，竖屏也完整居中入画。",
          duration: "37 分 16 秒",
          durationNote: "首条用户消息至末条助手消息的墙钟时间",
          tokens: "4,693,858",
          tokensNote: "含缓存读取；按会话 messages.jsonl 各次请求 usage 汇总",
          modelNote: "会话记录标识为 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort max",
          href: "works/clocktower-tram-station-minimax-code-m4-max/index.html",
          thumb: "works/clocktower-tram-station-minimax-code-m4-max/preview/hero-thumb.webp",
          poster: "works/clocktower-tram-station-minimax-code-m4-max/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "snowy-onsen-inn",
      title: "雪夜日式温泉旅馆",
      subtitle: "飘雪月夜中的日式木屋露天风吕",
      uniquePoint: "积雪深瓦两层日式温泉旅馆透出暖黄障子窗光，前方天然岩石围合升腾蒸汽的蓝绿露天风吕，配竹林、红叶树与飘落细雪。",
      source: "@歪斯Wise",
      workDir: "works/snowy-onsen-inn",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      prompt: "请制作一个精致的「雪夜日式温泉旅馆」微缩3D场景，以第三人称视角观察整个场景，整体像可以自由拖拽、旋转、缩放观看的收藏级微缩模型。\n\n场景主体：两层传统日式木屋，深色积雪屋顶、浅灰墙面、木梁柱、纸质推拉窗和阳台，室内暖黄灯光。\n\n空间结构与环境细节：前方天然岩石围绕的蓝绿色露天温泉，蒸汽、石头步道、木平台、竹篱笆、石灯笼；左侧竹林、红叶树、盆景和积雪灌木，细小雪花飘落，完整正方形底座。\n\n视觉风格与光照：冷蓝月光与暖金室内灯，细腻积雪、木材、岩石与水体，深蓝夜空背景。\n\n整体采用高精细建模、日式动画三渲二风格，轮廓清晰而柔和，材质干净且具有差异化层次，柔和环境光与细腻阴影。采用三分之四等距视角，略微俯视，主体居中并完整展示所有结构，构图紧凑、层次清晰，呈现精致的收藏级模型质感。不要出现人物、UI、边框、水印和无关装饰。",
      variants: [
        {
          id: "antigravity-neon-extra",
          model: "Gemini 4 Neon Extra",
          agent: "Antigravity",
          date: "2026-12-02 19:05 PST",
          dateNote: "2026-12-02 18:38 PST 开工，2026-12-02 19:05 PST 交付；单次无中断完成。",
          duration: "26 分 52 秒",
          tokens: "4,922,630",
          tokensNote: "含缓存读取",
          modelNote: "日志模型标识为 gemini-4-neon-xhigh",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "claude-code-m4-max",
          model: "MiniMax-M4 Max",
          agent: "Claude Code",
          date: "2026-12-03 18:29 PST",
          dateNote: "2026-12-03 17:20 PST 开工，18:29 PST 交付；单会话完成，中途一次接口请求自动重试。",
          uniquePoint: "入母屋造屋顶的旅馆覆着厚雪和檐下冰凌，岩石围合的蓝绿露天风吕有蒸汽和竹筒出水，庭园里是竹林、覆雪红叶树和石台盆景，细雪持续飘落。",
          duration: "68 分 55 秒",
          tokens: "18,876,389",
          tokensNote: "含缓存读取；按会话日志 modelUsage 汇总",
          modelNote: "日志模型标识为 MiniMax-M4[1m]，推理强度 --effort max",
          href: "works/snowy-onsen-inn-claude-code-m4-max/index.html",
          thumb: "works/snowy-onsen-inn-claude-code-m4-max/preview/hero-thumb.webp",
          poster: "works/snowy-onsen-inn-claude-code-m4-max/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "attic-music-studio",
      title: "阁楼音乐工作室",
      subtitle: "剖切斜顶阁楼里的暖橙音乐创作间",
      uniquePoint: "三角斜屋顶阁楼正面剖切呈现左右分区，左侧齐全音乐制作台与设备，右侧几何地毯沙发休闲角，屋梁垂挂暖黄串灯。",
      source: "@歪斯Wise",
      workDir: "works/attic-music-studio",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      prompt: "请制作一个精致的「阁楼音乐工作室」微缩3D场景，以第三人称视角观察整个场景，整体像可以自由拖拽、旋转、缩放观看的收藏级微缩模型。\n\n场景主体：三角斜屋顶阁楼，切除正面墙体和部分屋顶，深色瓦片、木梁、红棕砖墙和浅灰侧墙。\n\n空间结构与环境细节：左侧音乐工作台、显示器、键盘、音响、混音器、麦克风、唱片与置物架；右侧几何地毯、沙发、茶几、落地灯、盆栽、储物柜、自行车、相框，屋梁暖黄串灯，深色正方形底座。\n\n视觉风格与光照：暖橙与局部红色氛围灯，木地板、砖墙、金属和布艺材质，深灰背景。\n\n整体采用高精细建模、日式动画三渲二风格，轮廓清晰而柔和，材质干净且具有差异化层次，柔和环境光与细腻阴影。采用三分之四等距视角，略微俯视，主体居中并完整展示所有结构，构图紧凑、层次清晰，呈现精致的收藏级模型质感。不要出现人物、UI、边框、水印和无关装饰。",
      variants: [
        {
          id: "antigravity-neon-extra",
          model: "Gemini 4 Neon Extra",
          agent: "Antigravity",
          date: "2026-12-02 19:05 PST",
          dateNote: "2026-12-02 18:38 PST 开工，2026-12-02 19:05 PST 交付；单次无中断完成。",
          duration: "26 分 41 秒",
          tokens: "5,398,155",
          tokensNote: "含缓存读取",
          modelNote: "日志模型标识为 gemini-4-neon-xhigh",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "claude-code-m4-max",
          model: "MiniMax-M4 Max",
          agent: "Claude Code",
          date: "2026-12-03 17:47 PST",
          dateNote: "2026-12-03 17:20 PST 开工，17:47 PST 交付；单次无中断完成。",
          uniquePoint: "剖切阁楼左侧是带动态电平表显示器的制作台，右侧是几何地毯沙发角，屋梁暖黄串灯之外还有工作台后沿的红色灯带。",
          duration: "26 分 19 秒",
          tokens: "6,444,575",
          tokensNote: "含缓存读取；按会话日志 modelUsage 汇总",
          modelNote: "日志模型标识为 MiniMax-M4[1m]，推理强度 --effort max",
          href: "works/attic-music-studio-claude-code-m4-max/index.html",
          thumb: "works/attic-music-studio-claude-code-m4-max/preview/hero-thumb.webp",
          poster: "works/attic-music-studio-claude-code-m4-max/preview/hero-stage.webp"
        }
      ]
    },
    {
      id: "canal-side-restaurant",
      title: "运河边的日式餐馆",
      subtitle: "垂柳石拱桥与透明运河边的传统餐馆",
      uniquePoint: "两三层白墙深木水乡餐馆挂满暖光纸灯笼，左侧巨幅垂柳与竹林映衬前方透明青绿运河、石拱桥、睡莲锦鲤与木码头。",
      source: "@歪斯Wise",
      workDir: "works/canal-side-restaurant",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      prompt: "请制作一个精致的「运河边的日式餐馆」微缩3D场景，以第三人称视角观察整个场景，整体像可以自由拖拽、旋转、缩放观看的收藏级微缩模型。\n\n场景主体：两至三层传统水乡餐馆，白墙、深色木梁、瓦片屋顶、木阳台、纸灯笼和明亮室内。\n\n空间结构与环境细节：左侧巨大垂柳、竹林、苔藓和蕨类；前方蓝绿色运河、灰色石拱桥、石板台阶、睡莲、水草、鱼群、木码头和木桶；正方形底座展示石材和混凝土层次。\n\n视觉风格与光照：湿润石材、木材、垂柳与透明水体，暖黄室内灯和青绿水面，浅灰蓝背景。\n\n整体采用高精细建模、日式动画三渲二风格，轮廓清晰而柔和，材质干净且具有差异化层次，柔和环境光与细腻阴影。采用三分之四等距视角，略微俯视，主体居中并完整展示所有结构，构图紧凑、层次清晰，呈现精致的收藏级模型质感。不要出现人物、UI、边框、水印和无关装饰。",
      variants: [
        {
          id: "antigravity-neon-extra",
          model: "Gemini 4 Neon Extra",
          agent: "Antigravity",
          date: "2026-12-02 19:02 PST",
          dateNote: "2026-12-02 18:38 PST 开工，2026-12-02 19:02 PST 交付；单次无中断完成。",
          duration: "23 分 45 秒",
          tokens: "5,150,001",
          tokensNote: "含缓存读取",
          modelNote: "日志模型标识为 gemini-4-neon-xhigh",
          href: "index.html",
          poster: "preview/hero-stage.webp"
        },
        {
          id: "claude-code-m4-max",
          model: "MiniMax-M4 Max",
          agent: "Claude Code",
          date: "2026-12-03 18:02 PST",
          dateNote: "2026-12-03 17:20 PST 开工，18:02 PST 交付；单次无中断完成。",
          uniquePoint: "三层白墙木梁餐馆每层都有瓦屋面和环绕木阳台，门前石板台阶伸入半透明运河，水下鱼群、水草和水面睡莲都看得见。",
          duration: "41 分 53 秒",
          tokens: "7,585,525",
          tokensNote: "含缓存读取；按会话日志 modelUsage 汇总",
          modelNote: "日志模型标识为 MiniMax-M4[1m]，推理强度 --effort max",
          href: "works/canal-side-restaurant-claude-code-m4-max/index.html",
          thumb: "works/canal-side-restaurant-claude-code-m4-max/preview/hero-thumb.webp",
          poster: "works/canal-side-restaurant-claude-code-m4-max/preview/hero-stage.webp"
        }
      ]
    },
    // ── END 16 套微缩世界 Diorama ──
  ];


  function asPendingWork(item) {
    return {
      id: item.id,
      title: item.title,
      subtitle: item.subtitle || "",
      uniquePoint: item.uniquePoint || "",
      source: item.source || "",
      sourceLabel: item.sourceLabel || "",
      sourceUrl: item.sourceUrl || "",
      promptProvenance: item.promptProvenance || "",
      date: item.date || "",
      dateNote: item.dateNote || "",
      notes: item.notes || "",
      modelClaimed: item.modelClaimed || "",
      status: item.status || "待实测",
      kind: item.kind || "prompt-only",
      workDir: item.workDir || "",
      href: item.href || "",
      poster: item.poster || "",
      thumb: item.thumb || "",
      variants: Array.isArray(item.variants) ? item.variants : null,
      prompt: item.prompt || "",
      model: "",
      agent: "",
      duration: "",
      durationNote: "",
      tokens: "",
      tokensNote: "",
      testModel: ""
    };
  }

  // 已实测的条目：提示词仍留在 collection/pending-works.js 作为存档，这里接上
  // 真实场景、模型、耗时与 Token。用映射而不是把条目搬进 EXISTING_WORKS，
  // 是为了保住它在目录里的位置（第 17 件），也避免把实测结果写回提示词存档。
  const REALIZED_WORKS = {
    "glass-peacock": {
      kind: "scene",
      status: "已实测",
      subtitle: "三层琉璃眼羽的开屏展演",
      uniquePoint: "孔雀开场时 55 根琉璃尾羽全部展开。尾羽逐层摆动，光泽从扇面中央扫向两侧，随后合拢并重新开屏。",
      date: "2026-11-24 07:14:06 PST",
      dateNote: independentRunNote,
      workDir: "works/glass-peacock",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      variants: [{
        id: "codex", agent: "Codex", model: "GPT-6.2 Astra Ultra",
        date: "2026-11-24 07:14:06 PST",
        dateNote: independentRunNote,
        uniquePoint: "孔雀开场时 55 根琉璃尾羽全部展开。尾羽逐层摆动，光泽从扇面中央扫向两侧，随后合拢并重新开屏。",
        duration: "14 分 47 秒", tokens: "2,608,985",
        href: "index.html", poster: "preview/hero-stage.webp",
        routeIds: ["glass-peacock"]
      }]
    },
    "steampunk-clock-tower": {
      title: "雾港钟楼",
      subtitle: "月光下的蒸汽朋克小城",
      uniquePoint: "蒸汽朋克钟楼的钟面显示设备本地时间。飞艇绕塔飞过雾层，螺旋桨持续转动，镜头会自动环绕整座钟楼。",
      source: "Tripo 提示词页（署名 AgentSky）",
      promptProvenance: "本次使用用户提供的中文提示词，与现有存档正文一致。",
      kind: "scene",
      status: "已实测",
      routeId: "mist-harbor-clocktower",
      date: "2026-11-24 05:52:41 PST",
      dateNote: independentRunNote,
      workDir: "works/mist-harbor-clocktower",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      variants: [{
        id: "codex", agent: "Codex", model: "GPT-6.2-Sol Ultra",
        date: "2026-11-24 05:52:41 PST",
        dateNote: independentRunNote,
        uniquePoint: "蒸汽朋克钟楼的钟面显示设备本地时间。飞艇绕塔飞过雾层，螺旋桨持续转动，镜头会自动环绕整座钟楼。",
        duration: "14 分 59 秒", tokens: "2,000,845",
        href: "index.html", poster: "preview/hero-stage.webp",
        routeIds: ["mist-harbor-clocktower"]
      }]
    },
    "penguin-island-sandbox": {
      kind: "scene",
      status: "已实测",
      subtitle: "在前海湾的半岛上步行观察五组建筑",
      uniquePoint: "可以用企鹅化身在岛上漫游，也能从空中观察人车、水面和降雨。选中五组建筑中的一组即可查看资料、剖开楼层，电影导览会自动转到下一处。",
      routeId: "penguin-island-sandbox",
      date: "2026-11-24 05:29:20 PST",
      dateNote: independentRunNote,
      workDir: "works/penguin-island",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      variants: [{
        id: "codex", agent: "Codex", model: "GPT-6.2 Astra Ultra",
        date: "2026-11-24 05:29:20 PST",
        dateNote: independentRunNote,
        uniquePoint: "可以用企鹅化身在岛上漫游，也能从空中观察人车、水面和降雨。选中五组建筑中的一组即可查看资料、剖开楼层，电影导览会自动转到下一处。",
        duration: "23 分 19 秒", tokens: "2,914,008",
        href: "index.html", poster: "preview/hero-stage.webp",
        routeIds: ["penguin-island-sandbox", "penguin-island"]
      }]
    },
    "pop-up-paper-city": {
      title: "纸上都市",
      subtitle: "用纸质拉环展开一座立体书小城",
      uniquePoint: "拖动珊瑚色纸环，墙面、屋顶、遮阳篷和树冠从纸面展开，连猫咪的窗扇也随折页开合。",
      source: "用户提供中文提示词，与 Tripo 署名 shmopix 的中文存档一致。",
      kind: "scene",
      status: "已实测",
      routeId: "paper-city",
      date: "2026-11-24 05:32:28 PST",
      dateNote: independentRunNote,
      workDir: "works/paper-city",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      variants: [{
        id: "codex", agent: "Codex", model: "GPT-6.2 Astra Ultra",
        date: "2026-11-24 05:32:28 PST",
        dateNote: independentRunNote,
        uniquePoint: "拖动珊瑚色纸环，墙面、屋顶、遮阳篷和树冠从纸面展开，连猫咪的窗扇也随折页开合。",
        duration: "39 分 38 秒", tokens: "3,230,710",
        href: "index.html", poster: "preview/hero-stage.webp",
        routeIds: ["paper-city"]
      }]
    },
    "railroad-world-voxel": {
      kind: "scene",
      status: "已实测",
      uniquePoint: "木桌上的 HO 比例铁路把主线环路、调车场、机车库、工业区、港口和小镇连在一起。",
      routeId: "railroad-world-voxel",
      date: "2026-11-24 04:26:27 PST",
      dateNote: independentRunNote,
      workDir: "works/railroad-world-voxel",
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      variants: [
        {
          id: "codex",
          agent: "Codex",
          model: "GPT-6.2-Sol Ultra",
          date: "2026-11-24 04:26:27 PST",
          dateNote: independentRunNote,
          uniquePoint: "木桌上的 HO 比例铁路把主线环路、调车场、机车库、工业区、港口和小镇连在一起。",
          duration: "35 分 35 秒",
          tokens: "4,309,719",
          href: "index.html",
          sceneHref: "index.html?embed=1",
          poster: "preview/hero-stage.webp",
          routeIds: ["railroad-world-voxel"]
        },
        {
          id: "codex-astra",
          agent: "Codex",
          model: "GPT-6.2 Astra Ultra",
          date: "2026-11-24 04:26:36 PST",
          dateNote: independentRunNote,
          uniquePoint: "黄铜湾的蒸汽客车和柴油货车沿双环线路绕行。桌前的红色速度杆控制启停和加速，转车台可以对准机库或调车线。",
          duration: "33 分 29 秒",
          tokens: "4,462,391",
          href: "index-astra.html",
          thumb: "preview/astra-thumb.webp",
          poster: "preview/astra-stage.webp",
          routeIds: ["railroad-world-voxel-astra"]
        }
      ]
    },
    "opus-medieval-kingdom": {
      kind: "scene",
      status: "已实测",
      uniquePoint: "羽冠家族的石灰岩要塞：陶瓦尖顶、墨色珊瑚红与古金旗帜、门楼名牌 REGNUM OPUS、礼拜堂尖顶的金羽笔风标。吊桥与城门可开合，卫兵沿城墙巡逻，总览、庭院与城垛可切换，并有白天、日落与夜晚。",
      routeId: "opus-medieval-kingdom",
      date: "2026-11-19",
      dateNote: "实测耗时 45 分 6 秒；目录接入不计入。",
      workDir: "works/opus-medieval-kingdom",
      thumb: "preview/hero-thumb.webp",
      variants: [
        {
          id: "cursor-grok-4-7",
          model: "Grok 4.7 High Fast",
          agent: "Cursor",
          duration: "45 分 6 秒",
          tokens: "未知",
          href: "index.html",
          poster: "preview/hero-stage.webp",
          routeIds: ["opus-medieval-kingdom"]
        }
      ]
    },
    "the-last-carriage": {
      kind: "scene",
      status: "已实测",
      uniquePoint: "博物馆展柜里的万圣节铁路村：三节车厢的迷你幽灵列车每穿一次隧道，站台上就少一个人、最后一节车厢的窗里多一个身影；36 秒固定逻辑循环，复位全部藏在隧道遮挡的时间窗里，三只手雕南瓜灯的洞是真的通的。",
      routeId: "the-last-carriage",
      date: "2026-11-20",
      dateNote: "实测耗时 3 小时 38 分 19 秒；目录接入不计入。",
      workDir: "works/the-last-carriage",
      thumb: "preview/hero-thumb.webp",
      variants: [
        {
          id: "deepseek-v4-1-flash",
          model: "DeepSeek V4.1 Flash 1017 Max",
          agent: "DeepSeek Harness",
          duration: "3 小时 38 分 19 秒",
          tokens: "139M",
          href: "index.html",
          poster: "preview/hero-stage.webp",
          routeIds: ["the-last-carriage"]
        }
      ]
    },
    "windsock-pixel-airfield": {
      kind: "scene",
      status: "已实测",
      uniquePoint: "同一套真实动力学跑四架飞机：Sparrow 完成两次连续起落与全停，Kestrel 离场再返场卸客，Bumblebee 烟雾通场加两个筋斗一个横滚，Rotor 5 加速度姿态绕场；叠加单车道滑行道预留、顺风换跑道与 480×300 像素量化管线。",
      routeId: "windsock-field",
      date: "2026-11-19 08:27 PST",
      dateNote: "本次会话 08:27 起做，18:38 交付首版；目录接入与封面重塑不计入 40 分 19 秒的实测耗时。",
      workDir: "works/windsock-field",
      thumb: "preview/hero-thumb.webp",
      variants: [
        {
          id: "kimi-k3-1-pro",
          model: "Kimi K3.1 Pro",
          agent: "WorkBuddy",
          duration: "40 分 19 秒",
          tokens: "305.64 积分",
          href: "index.html",
          poster: "preview/hero-stage.webp",
          routeIds: ["windsock-field", "windsock", "airfield"]
        }
      ]
    },
    "north-atlantic-storm": {
      kind: "scene",
      status: "已实测",
      routeId: "north-atlantic-storm",
      date: "2026-11-19 17:56 PST",
      dateNote: "本次会话 17:56 起做，18:48 交付首版（含三轮截图复核与修复）。",
      workDir: "works/north-atlantic-storm",
      thumb: "preview/hero-thumb.webp",
      variants: [
        {
          id: "deepseek",
          model: "qwen4-max-preview",
          agent: "DeepSeek Harness",
          duration: "52 分",
          tokens: "8.8M",
          href: "index.html",
          poster: "preview/hero-stage.webp",
          routeIds: ["north-atlantic-storm", "storm"]
        }
      ]
    },
    "lunar-resin-prompt-v1": {
      title: "月球湖泊",
      subtitle: "封在树脂块里的月面湖泊与地质剖面",
      uniquePoint: "湖水前切面与岩层外沿齐平；水下光斑只落在有水的湖底；角落标题只留「月栖」。",
      kind: "scene",
      status: "已实测",
      // 条目 id 是提示词存档的键，地址栏用更短的别名。
      routeId: "moon-lake",
      date: "2026-11-19 07:25 PST",
      dateNote: "本次会话 07:25 起做，11:33 交付首版。",
      workDir: "works/moon-lake",
      thumb: "preview/hero-thumb.webp",
      variants: [
        {
          id: "deepseek",
          model: "DeepSeek V4.1 Flash 1017 Max",
          agent: "DeepSeek Harness",
          duration: "3 小时 48 分",
          tokens: "162,146,287",
          href: "index.html",
          poster: "preview/hero-stage.webp",
          routeIds: ["moon-lake", "lunar-lake"]
        }
      ]
    },
    "volcano-island-playable": {
      kind: "scene",
      status: "已实测",
      uniquePoint: "10×10 玻璃水箱里的可玩火山岛：熔岩元胞流动冷却成玄武岩并抬高地形，入海加速堆积直到造出新陆地（100% 烟花）；挖掘沟渠、雨云冷却、打水漂记录，水面下还睡着一条小龙。",
      routeId: "volcano-island-playable",
      date: "2026-11-23",
      dateNote: "本次会话制作耗时 2 小时 30 分 31 秒；目录接入、截图与封面不计入。",
      workDir: "works/volcano-island",
      thumb: "preview/hero-thumb.webp",
      variants: [
        {
          id: "deepseek",
          model: "DeepSeek V4.1 Flash 1017 Max",
          agent: "DeepSeek Harness",
          duration: "2 小时 30 分 31 秒",
          tokens: "94.3M",
          href: "index.html",
          sceneHref: "index.html?embed=1",
          poster: "preview/hero-stage.webp",
          routeIds: ["volcano-island-playable", "volcano-island"]
        },
        {
          id: "zcode",
          model: "GLM-5.4 Max",
          agent: "ZCode",
          duration: "4 小时 12 分",
          tokens: "100.5M",
          href: "index-zcode.html",
          sceneHref: "index-zcode.html?embed=1",
          thumb: "preview/hero-thumb-zcode.webp",
          poster: "preview/hero-stage-zcode.webp",
          routeIds: ["volcano-island-zcode"]
        }
      ]
    },
    "movement-exploded-view": {
      subtitle: "47 零件竖直展开的制表工程插画",
      uniquePoint: "47 个零件沿中轴线竖直爆炸、55 条编号按真实装配顺序自表镜排到底盖防水圈；全图共用同一套等轴测椭圆与中轴装配点划线，齿轮按模数出齿廓、夹板带日内瓦波纹与宝石轴承，左右标注引线零交叉；纯内联 SVG 程序化绘制，无位图无依赖，两次渲染逐像素一致。",
      kind: "scene",
      status: "已实测",
      routeId: "movement-exploded-view",
      date: "2026-11-23",
      dateNote: "本次会话 2026-11-22 21:01 PST 起做，次日 08:43 PST 完成作品（跨夜，含中断停顿）；目录接入不计入。",
      workDir: "works/movement-exploded-view",
      thumb: "preview/hero-thumb.webp",
      variants: [
        {
          id: "zcode",
          model: "GLM-5.4 Max",
          agent: "ZCode",
          duration: "7 小时",
          tokens: "38,583,254",
          href: "index.html",
          poster: "preview/hero-stage.webp",
          routeIds: ["movement-exploded-view"]
        }
      ]
    }
  };

  // 同批实测共用的模型、Agent 和交付路径。用量含缓存读取，按件记录。
  const CODEX_ASTRA_RUNS = [
    {
      id: "construction-site-voxel", date: "2026-11-24 05:01:23 PST", dateNote: "同一独立会话完成初版和返修，Token 与耗时按各轮制作及验收合计，等待返修授权的时间另计。",
      assetRevision: "2026-11-24 06:22:32 PST",
      duration: "48 分 16 秒", tokens: "6,656,925",
      uniquePoint: "挖掘机装满渣土车，货车运土、侧卸后空车返回。两台塔吊在楼体间起吊，地面还有搅拌罐车、平整场地的装载机和作业工人。"
    },
    {
      id: "jelly-snow-globe-village", date: "2026-11-24 05:01:42 PST", dateNote: independentRunNote,
      duration: "32 分 26 秒", tokens: "8,503,586",
      uniquePoint: "摇动雪花球，6,000 片雪花在八栋果冻小屋和钟楼之间翻起，建筑随之摆动。"
    },
    {
      id: "voxel-sky-turtle", date: "2026-11-24 05:02:03 PST", dateNote: independentRunNote,
      duration: "30 分 13 秒", tokens: "2,932,935",
      uniquePoint: "巨龟划动鳍肢，背上的秋林和灯塔随它起伏。座头鲸绕岛穿过云海，身后留下一道闪光尾迹，岛上还能看见盘旋的海鸥、炊烟、落叶和瀑布。"
    },
    {
      id: "voxel-mammoth-fortress", date: "2026-11-24 05:03:27 PST", dateNote: independentRunNote,
      duration: "36 分 28 秒", tokens: "6,837,705",
      uniquePoint: "猛犸象驮着霜堡迈步，落脚时扬起雪雾。堡垒上旗帜飘动、冰晶转动，冰龙从云层升起，带着雪花轨迹绕行并向前喷霜。"
    },
    {
      id: "stillwater-moonlit-swamp", date: "2026-11-24 05:13:04 PST", dateNote: independentRunNote,
      duration: "38 分 18 秒", tokens: "4,799,405",
      uniquePoint: "小船在月夜沼泽中缓缓漂行，月光和船灯各自在水面留下移动的倒影。镜头从船侧后方转到船尾时，可以看到飞鸟振翅。"
    },
    {
      id: "verdant-dino-island", date: "2026-11-24 05:20:25 PST", dateNote: independentRunNote,
      duration: "40 分 26 秒", tokens: "4,336,381",
      uniquePoint: "恐龙在双层瀑布旁自由漫游，遇到食物会走近低头进食，破壳的幼龙也会加入。"
    },
    {
      id: "pirate-jelly", date: "2026-11-24 05:34:13 PST", dateNote: independentRunNote,
      duration: "42 分 19 秒", tokens: "4,368,776",
      uniquePoint: "果冻方块里装着海盗船、宝箱、金币和篝火。倾斜方块或搅动水面，拉动小船后它会回到锚点，棕榈叶、海盗旗和火焰也随时间变化。"
    },
    {
      id: "amazon-jelly", date: "2026-11-24 05:37:12 PST", dateNote: independentRunNote,
      duration: "1 小时 1 分 03 秒", tokens: "6,744,701",
      uniquePoint: "涨水时，鱼群游入原先露出水面的地带，巨骨舌鱼吃掉落果，水豚移往高处。"
    },
    {
      id: "wonderlight-amusement-park", date: "2026-11-24 05:39:57 PST", dateNote: independentRunNote,
      duration: "29 分 14 秒", tokens: "3,605,927",
      uniquePoint: "五节过山车沿坡道变速，摩天轮的十二个吊舱在转动中始终保持直立。木马、茶杯和海盗船各自运动，夜间还能点亮设施和道路，放起彩色烟花。"
    },
    {
      id: "voxel-pumpkin-island", date: "2026-11-24 05:40:12 PST", dateNote: independentRunNote,
      duration: "27 分 18 秒", tokens: "2,699,206",
      uniquePoint: "烛火点燃后，巨型南瓜的眼睛、鼻子和露齿笑容一起亮起，随火光闪烁。女巫拖着紫绿火花绕岛飞过，蝙蝠、幽灵与鬼火在飘着绿烟的屋顶间穿行。"
    },
    {
      id: "haunted-victorian-mansion", date: "2026-11-24 05:51:24 PST", dateNote: independentRunNote,
      duration: "22 分 17 秒", tokens: "3,476,065",
      uniquePoint: "满月下的庄园窗内烛光闪动，鬼火沿窗移动，幽灵绕过屋顶的尖塔。闪电照亮坡上的墓地时，能看见蝙蝠从塔楼飞出，门廊的南瓜灯仍亮着。"
    },
    {
      id: "voxel-reef-shipwreck", date: "2026-11-24 06:00:53 PST", dateNote: independentRunNote,
      duration: "20 分 37 秒", tokens: "3,316,604",
      uniquePoint: "鱼群在珊瑚和一艘破损的双桅沉船之间穿行。水面的波纹缓缓变化，斜射入海的光束随之移动。"
    },
    {
      id: "toy-rocket-booster-catch", date: "2026-11-24 06:07:32 PST", dateNote: independentRunNote,
      duration: "17 分 41 秒", tokens: "2,045,329",
      uniquePoint: "点击发射后，玩具火箭顶端的级段分离飞走，助推器落回塔架旁。两条机械臂随即合拢，把它悬在发射台上方。"
    },
    {
      id: "ichiraku-ramen-diorama", date: "2026-11-24 06:07:41 PST", dateNote: independentRunNote,
      duration: "30 分 40 秒", tokens: "4,850,854",
      uniquePoint: "雨夜的一乐拉面馆里，鸣人用筷子夹面，手打在锅边搅动，菖蒲端碗上菜。店外雨落在水坑里泛起涟漪，柜台升起蒸汽，拉近还能看清蓝眼睛、胡须纹和木叶护额。"
    },
    {
      id: "rice-field-breeze", date: "2026-11-24 06:09:14 PST", dateNote: independentRunNote,
      duration: "23 分 55 秒", tokens: "2,321,170",
      uniquePoint: "从略高于稻穗的位置看向田面，一阵风横向推过稻田，近处的叶尖和低垂稻穗依次弯下。"
    },
    {
      id: "desert-campfire", date: "2026-11-24 06:12:08 PST", dateNote: independentRunNote,
      duration: "31 分 48 秒", tokens: "5,588,663",
      uniquePoint: "敏狐和黑尾长耳兔先后走进篝火旁，又各自离开。火焰与飞起的火星照亮地面，开启声音后可听到木柴爆裂、风声和虫鸣。"
    },
    {
      id: "oasis-jelly", date: "2026-11-24 06:13:43 PST", dateNote: independentRunNote,
      duration: "30 分 21 秒", tokens: "3,252,582",
      uniquePoint: "戳一下果冻，湖水、农田和商队所在的绿洲会一起摇晃，再慢慢平稳。商队沿小路抵达湖边，给六块农田浇水后，作物依次变绿、长高。"
    },
    {
      id: "mogao-caijing-xinghe", date: "2026-11-24 06:16:36 PST", dateNote: independentRunNote,
      duration: "42 分 43 秒", tokens: "5,579,883",
      uniquePoint: "窟口依次亮起，镜头穿过甬道，四身飞天从壁上腾起，飘带绕着藻井盘旋。方井展开后，星点连成北斗。"
    },
    {
      id: "day-of-dead-ofrenda", date: "2026-11-24 06:21:56 PST", dateNote: independentRunNote,
      duration: "16 分 47 秒", tokens: "1,972,357",
      uniquePoint: "花瓣小径通向三层亡灵节祭坛，万寿菊、糖骷髅和彩烛环绕供桌。帝王蝶从花拱间飞过，剪纸彩旗在月光下轻摆，右侧是白色教堂和钟楼。"
    },
    {
      id: "mangrove-lights", date: "2026-11-24 06:25:16 PST", dateNote: independentRunNote,
      duration: "26 分 37 秒", tokens: "4,102,323",
      uniquePoint: "1,600 只萤火虫在 140 棵红树之间同步闪烁。点击岸边，附近的萤火虫会散开再渐渐恢复同步，船身和水面则随潮位起伏。"
    },
    {
      id: "castle-jelly", date: "2026-11-24 06:33:16 PST", dateNote: independentRunNote,
      duration: "27 分 20 秒", tokens: "3,737,561",
      uniquePoint: "瀑布流进果冻城堡的水下世界，帆船在吊桥旁巡航。拖过水面能造浪，倾斜方块或触碰松树可观察回弹，入夜后城堡亮窗，还会自动升起烟花。"
    },
    {
      id: "tidepool-jelly", date: "2026-11-24 06:38:17 PST", dateNote: independentRunNote,
      duration: "29 分 07 秒", tokens: "5,452,370",
      uniquePoint: "涨潮时浅池逐渐注满，退潮露底后，鱼群转移到深水区。七种生物各有自己的动作，入夜后可以看到水体和部分生物发光。"
    },
    {
      id: "coffee-cup-marine", date: "2026-11-24 06:40:49 PST", dateNote: independentRunNote,
      duration: "27 分 59 秒", tokens: "4,049,035",
      uniquePoint: "全景里，杯碟、咖啡匙和几颗咖啡豆衬出海洋的尺寸。拉近杯口，能看到鱼群摆尾、气泡上浮，也可以跟随小丑鱼穿过浅礁和珊瑚花园。"
    },
    {
      id: "viking-longship-northbound", date: "2026-11-24 06:40:56 PST", dateNote: independentRunNote,
      duration: "50 分 54 秒", tokens: "10,175,749",
      uniquePoint: "维京长船沿岸向北划行，桨叶入水时留下水痕，船驶过后痕迹仍留在原来的水面。"
    },
    {
      id: "sakuragaoka-walkable-town", date: "2026-11-24 06:43:57 PST", dateNote: independentRunNote,
      duration: "32 分 51 秒", tokens: "5,740,205",
      uniquePoint: "24 家店铺和 40 棵樱花树围成小镇，28 名居民在街上步行、骑车或参拜。"
    },
    {
      id: "fresh-coat-graffiti", date: "2026-11-24 06:44:05 PST", dateNote: independentRunNote,
      duration: "34 分 29 秒", tokens: "4,670,015",
      uniquePoint: "后院墙上的涂鸦从第一笔画到签名，创作者手中的喷罐随笔画移动。下雨时两人避雨，等墙干了再按原笔顺补画，墙边还有会飞上屋顶的鸽子和转头的猫。"
    },
    {
      id: "lahore-truck-art", date: "2026-11-24 06:51:58 PST", dateNote: independentRunNote,
      duration: "22 分 06 秒", tokens: "2,658,627",
      uniquePoint: "彩绘卡车驶过夜里的拉合尔老城，车头和车侧的链条、铜铃各自摆动。车厢上的孔雀开屏可以拉近细看，远处可见巴基斯坦塔和巴德夏希清真寺。"
    },
    {
      id: "dotey-sakura-valley", date: "2026-11-24 06:59:22 PST", dateNote: independentRunNote,
      duration: "26 分 21 秒", tokens: "3,104,729",
      uniquePoint: "红桥和五重塔倒映在樱花山谷的河面，远处有一座雪山。蓝调、清晨与雨中三种氛围会改变这一片景色。"
    },
    {
      id: "small-planet-roam", date: "2026-11-24 07:00:37 PST", dateNote: independentRunNote,
      duration: "21 分 39 秒", tokens: "3,025,825",
      uniquePoint: "小狐狸 Pip 可以穿过钟楼小镇，沿木桥走进森林，也能跳进河里，顺水道绕这颗微型星球一圈。"
    },
    {
      id: "endless-procedural-world", date: "2026-11-24 07:07:27 PST", dateNote: independentRunNote,
      duration: "24 分 17 秒", tokens: "2,878,835",
      uniquePoint: "从松风湾沿小径拜访守林小屋，途中可以和赤狐结伴，或走进湖中换乘独木舟。"
    },
    {
      id: "datacenter-to-atom", date: "2026-11-24 07:08:49 PST", dateNote: independentRunNote,
      duration: "21 分 49 秒", tokens: "3,514,660",
      uniquePoint: "镜头飞入数据中心，机柜打开，GPU 滑出并拆解。随后视角进入芯片、穿过晶体管，停在硅原子上。"
    },
    {
      id: "cloud-dragon-city", date: "2026-11-24 07:16:50 PST", dateNote: independentRunNote,
      duration: "18 分 32 秒", tokens: "1,475,812",
      uniquePoint: "晨光照着一条青玉鎏金的东方巨龙，龙身盘绕云海之上的悬山宫阙。瀑布从岩壁落入云间，流水和微光给横幅画卷添上一层动态。"
    },
    {
      id: "zodiac-gongbi-scroll", date: "2026-11-24 07:18:35 PST", dateNote: independentRunNote,
      duration: "26 分 45 秒", tokens: "2,107,422",
      uniquePoint: "十二种生肖画在一幅绢本设色横卷上，分为上下两排。沿每排从右向左阅读，可以看到每只动物的完整身形。"
    },
  ];
  for (const { id, date, duration, tokens, dateNote, uniquePoint, assetRevision } of CODEX_ASTRA_RUNS) {
    REALIZED_WORKS[id] = {
      kind: "scene",
      status: "已实测",
      date,
      ...(dateNote && { dateNote }),
      ...(uniquePoint && { uniquePoint }),
      workDir: `works/${id}`,
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      variants: [{
        id: "codex", agent: "Codex", model: "GPT-6.2 Astra Ultra",
        duration, tokens, href: "index.html", poster: "preview/hero-stage.webp",
        ...(dateNote && { date, dateNote, uniquePoint, assetRevision })
      }]
    };
  }

  // Cursor / Grok 4.7 High Fast 第一批试跑。提示词仍留在 pending-works.js。
  // Token 在 Cursor 会话库里没有可用计数，写「未记录」，不估算。
  const CURSOR_GROK_RUNS = [
    {
      id: "esports-den-diorama",
      date: "2026-11-24 04:05 PST",
      duration: "38 分 34 秒",
      dateNote: "洛杉矶时间 04:05:29 至 04:44:03 为作品制作。目录接入不计入。Token 未记录：Cursor 会话库 usageData 为空，各消息 tokenCount 均为 0，不估算。"
    },
    {
      id: "mushroom-firefly-tram",
      date: "2026-11-24 04:05 PST",
      duration: "46 分 45 秒",
      dateNote: "洛杉矶时间 04:05:36 至 04:52:21 为作品制作。目录接入不计入。Token 未记录：Cursor 会话库 usageData 为空，各消息 tokenCount 均为 0，不估算。"
    },
    {
      id: "tiffany-stained-glass-lamp",
      date: "2026-11-24 04:08 PST",
      duration: "23 分 50 秒",
      dateNote: "洛杉矶时间 04:08:51 至 04:32:41 为作品制作。目录接入不计入。Token 未记录：Cursor 会话库 usageData 为空，各消息 tokenCount 均为 0，不估算。"
    },
    {
      id: "floating-shrine-star-whale",
      date: "2026-11-24 04:05 PST",
      duration: "23 分 32 秒",
      dateNote: "洛杉矶时间 04:05:56 至 04:29:28 为作品制作。目录接入不计入。Token 未记录：Cursor 会话库 usageData 为空，各消息 tokenCount 均为 0，不估算。"
    },
    {
      id: "dusk-seaside-slope-town",
      date: "2026-11-24 04:06 PST",
      duration: "21 分 38 秒",
      dateNote: "洛杉矶时间 04:06:09 至 04:27:47 为作品制作。目录接入不计入。Token 未记录：Cursor 会话库 usageData 为空，各消息 tokenCount 均为 0，不估算。"
    },
    {
      id: "cherry-basketball-court",
      date: "2026-11-24 06:16 PST",
      duration: "31 分 31 秒",
      dateNote: "洛杉矶时间 06:16:50 至 06:48:21 为作品制作。目录接入不计入。Token 未记录：Cursor 会话库 usageData 为空，各消息 tokenCount 均为 0，不估算。"
    },
    {
      id: "orbit-65-keyboard",
      date: "2026-11-24 06:17 PST",
      duration: "41 分 46 秒",
      dateNote: "洛杉矶时间 06:17:02 至 06:58:48 为作品制作。目录接入不计入。Token 未记录：Cursor 会话库 usageData 为空，各消息 tokenCount 均为 0，不估算。"
    },
    {
      id: "taishan-cloud-sunrise",
      date: "2026-11-24 06:22 PST",
      duration: "28 分 12 秒",
      dateNote: "洛杉矶时间 06:22:55 至 06:51:07 为作品制作。目录接入不计入。Token 未记录：Cursor 会话库 usageData 为空，各消息 tokenCount 均为 0，不估算。"
    },
    {
      id: "bakery-window-treats",
      date: "2026-11-24 06:17 PST",
      duration: "40 分 11 秒",
      dateNote: "洛杉矶时间 06:17:15 至 06:57:26 为作品制作。目录接入不计入。Token 未记录：Cursor 会话库 usageData 为空，各消息 tokenCount 均为 0，不估算。"
    },
    {
      id: "cactus-glass-terrarium",
      date: "2026-11-24 06:17 PST",
      duration: "32 分 42 秒",
      dateNote: "洛杉矶时间 06:17:25 至 06:50:07 为作品制作。目录接入不计入。Token 未记录：Cursor 会话库 usageData 为空，各消息 tokenCount 均为 0，不估算。"
    },
    {
      id: "bathtub-rubber-duck",
      date: "2026-11-24 06:17 PST",
      duration: "35 分 3 秒",
      dateNote: "洛杉矶时间 06:17:33 至 06:52:36 为作品制作。目录接入不计入。Token 未记录：Cursor 会话库 usageData 为空，各消息 tokenCount 均为 0，不估算。"
    },
    {
      id: "peach-tree-shake-drop",
      date: "2026-11-24 06:17 PST",
      duration: "36 分 6 秒",
      dateNote: "洛杉矶时间 06:17:41 至 06:53:47 为作品制作。目录接入不计入。Token 未记录：Cursor 会话库 usageData 为空，各消息 tokenCount 均为 0，不估算。"
    },
    {
      id: "storm-cloud-in-a-jar",
      date: "2026-11-24 06:17 PST",
      duration: "22 分 2 秒",
      dateNote: "洛杉矶时间 06:17:52 至 06:39:54 为作品制作。目录接入不计入。Token 未记录：Cursor 会话库 usageData 为空，各消息 tokenCount 均为 0，不估算。"
    },
    {
      id: "glass-marble-run",
      date: "2026-11-24 06:18 PST",
      duration: "31 分 19 秒",
      dateNote: "洛杉矶时间 06:18:04 至 06:49:23 为作品制作。目录接入不计入。Token 未记录：Cursor 会话库 usageData 为空，各消息 tokenCount 均为 0，不估算。"
    },
    {
      id: "crystal-chandelier-burst",
      date: "2026-11-24 06:18 PST",
      duration: "30 分 19 秒",
      dateNote: "洛杉矶时间 06:18:13 至 06:48:32 为作品制作。目录接入不计入。Token 未记录：Cursor 会话库 usageData 为空，各消息 tokenCount 均为 0，不估算。"
    }
  ];
  for (const { id, date, duration, dateNote } of CURSOR_GROK_RUNS) {
    REALIZED_WORKS[id] = {
      kind: "scene",
      status: "已实测",
      date,
      dateNote,
      workDir: `works/${id}`,
      thumb: "preview/hero-thumb.webp",
      showViewerHint: false,
      variants: [{
        id: "cursor-grok-4-7",
        agent: "Cursor",
        model: "Grok 4.7 High Fast",
        duration,
        tokens: "未记录",
        date,
        dateNote,
        href: "index.html",
        poster: "preview/hero-stage.webp"
      }]
    };
  }

  // GPT-6.2 Max / High · 第 75–100 题实测
  const CODEX_MAX_HIGH_RUNS = [
    {
      "id": "ice-cream-soda-float",
      "workDir": "works/ice-cream-soda-float",
      "variant": {
        "id": "codex-sol-max",
        "agent": "Codex",
        "model": "GPT-6.2-Sol Max",
        "date": "2026-11-24 08:04:09 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "25 分 29 秒",
        "tokens": "3243705",
        "uniquePoint": "液面随冰淇淋和樱桃落下出现波纹，颜色依次在蜜瓜绿、草莓粉、蓝绿和橙色之间过渡。右下角可重播。",
        "sourceLabel": "TwinBuild Lab",
        "href": "works/ice-cream-soda-float/index.html",
        "thumb": "works/ice-cream-soda-float/preview/hero-thumb.webp",
        "poster": "works/ice-cream-soda-float/preview/hero-stage.webp"
      }
    },
    {
      "id": "moss-garden-mushroom-pop",
      "workDir": "works/moss-garden-mushroom-pop",
      "variant": {
        "id": "codex-sol-max",
        "agent": "Codex",
        "model": "GPT-6.2-Sol Max",
        "date": "2026-11-24 08:04:34 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "24 分 35 秒",
        "tokens": "4005391",
        "uniquePoint": "雨停后能看到亮点形的孢子从地面升起。左右拖动能看见踏石绕池的布置、清水下的石子及逐渐打开的蕨叶。",
        "sourceLabel": "TwinBuild Lab",
        "href": "works/moss-garden-mushroom-pop/index.html",
        "thumb": "works/moss-garden-mushroom-pop/preview/hero-thumb.webp",
        "poster": "works/moss-garden-mushroom-pop/preview/hero-stage.webp"
      }
    },
    {
      "id": "four-seasons-tiny-tree",
      "workDir": "works/four-seasons-tiny-tree",
      "variant": {
        "id": "codex-sol-max",
        "agent": "Codex",
        "model": "GPT-6.2-Sol Max",
        "date": "2026-11-24 08:19:22 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "30 分 44 秒",
        "tokens": "4654837",
        "uniquePoint": "花瓣、落叶和雪花随风贴地，池面随季节从亮水变成薄冰。四季沿用同一树形和枝干。",
        "sourceLabel": "TwinBuild Lab",
        "href": "works/four-seasons-tiny-tree/index.html",
        "thumb": "works/four-seasons-tiny-tree/preview/hero-thumb.webp",
        "poster": "works/four-seasons-tiny-tree/preview/hero-stage.webp"
      }
    },
    {
      "id": "satin-ribbon-bow-loop",
      "workDir": "works/satin-ribbon-bow-loop",
      "variant": {
        "id": "codex-sol-max",
        "agent": "Codex",
        "model": "GPT-6.2-Sol Max",
        "date": "2026-11-24 08:30:03 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "31 分 44 秒",
        "tokens": "4295043",
        "uniquePoint": "打结处的褶皱、缎面的高光和软影顺着带子的起伏移动，颜色逐轮在酒红、雾玫瑰、香槟金和墨绿间渐变。",
        "sourceLabel": "TwinBuild Lab",
        "href": "works/satin-ribbon-bow-loop/index.html",
        "thumb": "works/satin-ribbon-bow-loop/preview/hero-thumb.webp",
        "poster": "works/satin-ribbon-bow-loop/preview/hero-stage.webp"
      }
    },
    {
      "id": "ink-bloom-in-glass",
      "workDir": "works/ink-bloom-in-glass",
      "variant": {
        "id": "codex-sol-max",
        "agent": "Codex",
        "model": "GPT-6.2-Sol Max",
        "date": "2026-11-24 08:50:09 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "29 分 25 秒",
        "tokens": "4461010",
        "uniquePoint": "洋红、橘、深青和紫在水中缠绕。杯口高光随镜头移动，杯底把窗光折到桌面。",
        "sourceLabel": "TwinBuild Lab",
        "href": "works/ink-bloom-in-glass/index.html",
        "thumb": "works/ink-bloom-in-glass/preview/hero-thumb.webp",
        "poster": "works/ink-bloom-in-glass/preview/hero-stage.webp"
      }
    },
    {
      "id": "honey-drizzle-pour",
      "workDir": "works/honey-drizzle-pour",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 08:04:29 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "18 分 13 秒",
        "tokens": "2400923",
        "uniquePoint": "沿碗边转动时可看到蜜带和积起的琥珀色线圈。蜜滴离开液面后再落回，在碗里推开短暂涟漪。",
        "sourceLabel": "TwinBuild Lab",
        "href": "works/honey-drizzle-pour/index.html",
        "thumb": "works/honey-drizzle-pour/preview/hero-thumb.webp",
        "poster": "works/honey-drizzle-pour/preview/hero-stage.webp"
      }
    },
    {
      "id": "cider-pond",
      "workDir": "works/cider-pond",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 08:04:28 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "25 分 48 秒",
        "tokens": "5594305",
        "uniquePoint": "落叶落到湖面会泛起细涟漪。拖到俯视角可以辨认鸭群、睡莲、芦苇与岸边倒影，自动旋转可以暂停。",
        "sourceLabel": "GitHub Gist @loktar00",
        "href": "works/cider-pond/index.html",
        "thumb": "works/cider-pond/preview/hero-thumb.webp",
        "poster": "works/cider-pond/preview/hero-stage.webp"
      }
    },
    {
      "id": "celestial-harp-gravity",
      "workDir": "works/celestial-harp-gravity",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 08:20:49 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "14 分 41 秒",
        "tokens": "1538449",
        "uniquePoint": "点按或拖甩可投放行星，靠近太阳时加速。穿过琴弦会使弦发光、颤动并发声，内轨短促，外轨余音较长。",
        "sourceLabel": "GitHub Gist @loktar00",
        "href": "works/celestial-harp-gravity/index.html",
        "thumb": "works/celestial-harp-gravity/preview/hero-thumb.webp",
        "poster": "works/celestial-harp-gravity/preview/hero-stage.webp"
      }
    },
    {
      "id": "lintel-stonehenge",
      "workDir": "works/lintel-stonehenge",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 08:30:33 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "19 分 17 秒",
        "tokens": "2768180",
        "uniquePoint": "牵引者、撑杆者和指挥者围着横梁分工。视角转到背面时可看见土坡、石料和立石顶端。",
        "sourceLabel": "GitHub Gist @loktar00",
        "href": "works/lintel-stonehenge/index.html",
        "thumb": "works/lintel-stonehenge/preview/hero-thumb.webp",
        "poster": "works/lintel-stonehenge/preview/hero-stage.webp"
      }
    },
    {
      "id": "living-asteroid",
      "workDir": "works/living-asteroid",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 08:50:10 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "13 分 18 秒",
        "tokens": "1765700",
        "uniquePoint": "溪水汇成一条亮蓝色瀑布沿岩层落下。伞盖轻轻起伏，拖转可看见另一侧的水面和植被。",
        "sourceLabel": "GitHub Gist @loktar00",
        "href": "works/living-asteroid/index.html",
        "thumb": "works/living-asteroid/preview/hero-thumb.webp",
        "poster": "works/living-asteroid/preview/hero-stage.webp"
      }
    },
    {
      "id": "abbey-at-vespers",
      "workDir": "works/abbey-at-vespers",
      "variant": {
        "id": "codex-astra-max",
        "agent": "Codex",
        "model": "GPT-6.2 Astra Max",
        "date": "2026-11-24 08:04:35 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "45 分 07 秒",
        "tokens": "8079123",
        "uniquePoint": "西立面花窗把光投在石地上，回廊中有修士缓步经过。庭院与背光屋顶保留冷暖对比。",
        "sourceLabel": "GitHub Gist @loktar00",
        "href": "works/abbey-at-vespers/index.html",
        "thumb": "works/abbey-at-vespers/preview/hero-thumb.webp",
        "poster": "works/abbey-at-vespers/preview/hero-stage.webp"
      }
    },
    {
      "id": "north-pole-village",
      "workDir": "works/north-pole-village",
      "variant": {
        "id": "codex-astra-max",
        "agent": "Codex",
        "model": "GPT-6.2 Astra Max",
        "date": "2026-11-24 08:04:28 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "50 分 46 秒",
        "tokens": "7598555",
        "uniquePoint": "玩具工房、邮亭和圣诞老人之家沿雪路布置。精灵往返送礼，烟囱里升起炊烟。",
        "sourceLabel": "GitHub Gist @loktar00",
        "href": "works/north-pole-village/index.html",
        "thumb": "works/north-pole-village/preview/hero-thumb.webp",
        "poster": "works/north-pole-village/preview/hero-stage.webp"
      }
    },
    {
      "id": "torchlight-depths",
      "workDir": "works/torchlight-depths",
      "variant": {
        "id": "codex-astra-max",
        "agent": "Codex",
        "model": "GPT-6.2 Astra Max",
        "date": "2026-11-24 08:23:03 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "43 分 57 秒",
        "tokens": "7952729",
        "uniquePoint": "前厅、石廊、蓄水圣所和墓室由拱门、台阶串起来。自动镜头沿巡游路线跟拍，可接手控制角色。",
        "sourceLabel": "GitHub Gist @loktar00",
        "href": "works/torchlight-depths/index.html",
        "thumb": "works/torchlight-depths/preview/hero-thumb.webp",
        "poster": "works/torchlight-depths/preview/hero-stage.webp"
      }
    },
    {
      "id": "glowing-tide-beach",
      "workDir": "works/glowing-tide-beach",
      "variant": {
        "id": "codex-astra-max",
        "agent": "Codex",
        "model": "GPT-6.2 Astra Max",
        "date": "2026-11-24 08:35:47 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "41 分 05 秒",
        "tokens": "6726767",
        "uniquePoint": "蓝光贴着浪峰、翻起的泡沫和刚被搅动的浅水移动。漂流木与黑石把视线留在近岸的变化上。",
        "sourceLabel": "GitHub Gist @loktar00",
        "href": "works/glowing-tide-beach/index.html",
        "thumb": "works/glowing-tide-beach/preview/hero-thumb.webp",
        "poster": "works/glowing-tide-beach/preview/hero-stage.webp"
      }
    },
    {
      "id": "voxel-house-sparrow",
      "workDir": "works/voxel-house-sparrow",
      "variant": {
        "id": "codex-astra-max",
        "agent": "Codex",
        "model": "GPT-6.2 Astra Max",
        "date": "2026-11-24 08:50:18 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "33 分 11 秒",
        "tokens": "3444504",
        "uniquePoint": "灰冠、浅颊、栗褐色翼羽和黑围嘴分区清楚。麻雀偶尔偏头、抖羽、换脚，转到正面仍能看清喙和趾爪。",
        "sourceLabel": "GitHub Gist @loktar00",
        "href": "works/voxel-house-sparrow/index.html",
        "thumb": "works/voxel-house-sparrow/preview/hero-thumb.webp",
        "poster": "works/voxel-house-sparrow/preview/hero-stage.webp"
      }
    },
    {
      "id": "dithered-samurai-pagoda",
      "workDir": "works/dithered-samurai-pagoda",
      "variant": {
        "id": "codex-astra-high",
        "agent": "Codex",
        "model": "GPT-6.2 Astra High",
        "date": "2026-11-24 08:04:36 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "14 分 26 秒",
        "tokens": "1486706",
        "uniquePoint": "可以拖过松树和石阶，从另一个侧面看武士与塔。切换视角时，远山、塔檐和树冠仍保持同一套 28 色网点。",
        "sourceLabel": "GitHub Gist @loktar00",
        "href": "works/dithered-samurai-pagoda/index.html",
        "thumb": "works/dithered-samurai-pagoda/preview/hero-thumb.webp",
        "poster": "works/dithered-samurai-pagoda/preview/hero-stage.webp"
      }
    },
    {
      "id": "tiny-floating-island-village",
      "workDir": "works/tiny-floating-island-village",
      "variant": {
        "id": "codex-astra-high",
        "agent": "Codex",
        "model": "GPT-6.2 Astra High",
        "date": "2026-11-24 08:04:29 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "16 分 10 秒",
        "tokens": "2175353",
        "uniquePoint": "能从桥边看到溪流与瀑布连成一线，从上方能转见整座村庄。昼夜缓慢交替，入夜后窗灯亮起。",
        "sourceLabel": "GitHub Gist @loktar00",
        "href": "works/tiny-floating-island-village/index.html",
        "thumb": "works/tiny-floating-island-village/preview/hero-thumb.webp",
        "poster": "works/tiny-floating-island-village/preview/hero-stage.webp"
      }
    },
    {
      "id": "pagoda-mountain-city",
      "workDir": "works/pagoda-mountain-city",
      "variant": {
        "id": "codex-astra-high",
        "agent": "Codex",
        "model": "GPT-6.2 Astra High",
        "date": "2026-11-24 08:29:25 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "19 分 29 秒",
        "tokens": "4303625",
        "uniquePoint": "塔、山石、红桥、灯笼和坡屋顶保持统一的方块尺度。可在开场环绕后接手镜头、点选方块或重建山城。",
        "sourceLabel": "Wesche Lab",
        "href": "works/pagoda-mountain-city/index.html",
        "thumb": "works/pagoda-mountain-city/preview/hero-thumb.webp",
        "poster": "works/pagoda-mountain-city/preview/hero-stage.webp"
      }
    },
    {
      "id": "winter-village-christmas-eve",
      "workDir": "works/winter-village-christmas-eve",
      "variant": {
        "id": "codex-astra-high",
        "agent": "Codex",
        "model": "GPT-6.2 Astra High",
        "date": "2026-11-24 08:49:12 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "19 分 53 秒",
        "tokens": "3284541",
        "uniquePoint": "四名滑冰者绕着浅蓝冰池滑行。冰面留有裂纹、滑痕和灯光倒影，地块剖面露出冻土、岩层与冰下暗水。",
        "sourceLabel": "Wikiprompt · Ivan Fioravanti",
        "href": "works/winter-village-christmas-eve/index.html",
        "thumb": "works/winter-village-christmas-eve/preview/hero-thumb.webp",
        "poster": "works/winter-village-christmas-eve/preview/hero-stage.webp"
      }
    },
    {
      "id": "ward7-cyberpunk-lower-city",
      "workDir": "works/ward7-cyberpunk-lower-city",
      "variant": {
        "id": "codex-astra-high",
        "agent": "Codex",
        "model": "GPT-6.2 Astra High",
        "date": "2026-11-24 08:55:32 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "19 分 01 秒",
        "tokens": "2499901",
        "uniquePoint": "楼外管线、窗内陈设、撑伞的行人和屋顶蒸汽一起构成密集的街景。全景、水街、巷弄、夜市、屋顶和背街可分别观看。",
        "sourceLabel": "JasonZhu.AI",
        "href": "works/ward7-cyberpunk-lower-city/index.html",
        "thumb": "works/ward7-cyberpunk-lower-city/preview/hero-thumb.webp",
        "poster": "works/ward7-cyberpunk-lower-city/preview/hero-stage.webp"
      }
    },
    {
      "id": "paris-1888-eiffel",
      "workDir": "works/paris-1888-eiffel",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 10:24:26 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "18 分 37 秒",
        "tokens": 2173802,
        "uniquePoint": "浮岛上的一八八八年巴黎，铁塔只建到一半：已完成的第一层平台、尚未长完的第二层和只剩骨架的顶部，工地、塞纳河与人群同时动着。",
        "sourceLabel": "3d-prompt.com @semichenkko",
        "href": "works/paris-1888-eiffel/index.html",
        "thumb": "works/paris-1888-eiffel/preview/hero-thumb.webp",
        "poster": "works/paris-1888-eiffel/preview/hero-stage.webp"
      }
    },
    {
      "id": "golden-gate-voxel",
      "workDir": "works/golden-gate-voxel",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 10:34:04 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "16 分 50 秒",
        "tokens": 2223386,
        "uniquePoint": "用体素搭出可辨认的金门大桥和两岸轮廓，用滑杆改变一天中的时刻、雾的浓度和桥面车流；夜里桥塔、城市和船灯一起亮起来。",
        "sourceLabel": "linux.do @k452b",
        "href": "works/golden-gate-voxel/index.html",
        "thumb": "works/golden-gate-voxel/preview/hero-thumb.webp",
        "poster": "works/golden-gate-voxel/preview/hero-stage.webp"
      }
    },
    {
      "id": "lowpoly-camping-island",
      "workDir": "works/lowpoly-camping-island",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 10:43:21 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "13 分 09 秒",
        "tokens": 997088,
        "uniquePoint": "不规则的低多边形浮岛上有帐篷、松树、小溪和会冒火星的篝火，整座岛轻轻起伏；一颗昼夜按钮让帐篷从内部亮起来，水面映出火光。",
        "sourceLabel": "3d-prompt.com · ChinaAI Notes",
        "href": "works/lowpoly-camping-island/index.html",
        "thumb": "works/lowpoly-camping-island/preview/hero-thumb.webp",
        "poster": "works/lowpoly-camping-island/preview/hero-stage.webp"
      }
    },
    {
      "id": "corner-court-streetball",
      "workDir": "works/corner-court-streetball",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 10:48:55 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "18 分 00 秒",
        "tokens": 1599113,
        "uniquePoint": "把浮着的城市街角半场做成可玩的二人街球：投篮、传球、抢板和天气会改变场地的湿度和积水，还可以在像素风和清晰立体之间切换。",
        "sourceLabel": "3d-prompt.com · Vib3Coded",
        "href": "works/corner-court-streetball/index.html",
        "thumb": "works/corner-court-streetball/preview/hero-thumb.webp",
        "poster": "works/corner-court-streetball/preview/hero-stage.webp"
      }
    },
    {
      "id": "polgrain-pier-fishing",
      "workDir": "works/polgrain-pier-fishing",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 10:51:38 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "15 分 49 秒",
        "tokens": 720241,
        "uniquePoint": "像素风的浮岛渔港里，钓手会抛竿、中鱼和搏斗，帆船出海收网，敲钟可以把船唤回来；玩的是一整座会过日子的港口，不是树脂里的集装箱码头。",
        "sourceLabel": "3d-prompt.com · NinjaCodex",
        "href": "works/polgrain-pier-fishing/index.html",
        "thumb": "works/polgrain-pier-fishing/preview/hero-thumb.webp",
        "poster": "works/polgrain-pier-fishing/preview/hero-stage.webp"
      }
    },
    {
      "id": "planetary-engine-diorama",
      "workDir": "works/planetary-engine-diorama",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 10:54:10 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "7 分 18 秒",
        "tokens": 193528,
        "uniquePoint": "把一座工业级的行星发动机做成可旋转的立体模型：多层金属环围着高亮的核心，强调结构和力量感，而不是腕表零件的爆炸图。",
        "sourceLabel": "vibe-demo @mm17798666452",
        "href": "works/planetary-engine-diorama/index.html",
        "thumb": "works/planetary-engine-diorama/preview/hero-thumb.webp",
        "poster": "works/planetary-engine-diorama/preview/hero-stage.webp"
      }
    }
  ];
  for (const { id, workDir, variant } of CODEX_MAX_HIGH_RUNS) {
    const existing = REALIZED_WORKS[id];
    if (existing) {
      existing.variants = [...(existing.variants || []), variant];
      continue;
    }
    REALIZED_WORKS[id] = {
      kind: "scene",
      status: "已实测",
      workDir,
      thumb: variant.thumb,
      showViewerHint: false,
      variants: [variant]
    };
  }
  // 第 75–100 题实测数据结束

  // 同题换工具复测：WorkBuddy 用积分计量，Token 记「未记录」，不换算。
  const WORKBUDDY_RUNS = [
    {
      id: "planetary-engine-diorama",
      workDir: "works/planetary-engine-diorama",
      variant: {
        id: "workbuddy",
        agent: "WorkBuddy",
        model: "DeepSeek V4.1 Flash 1017 High",
        date: "2026-11-24 09:52:23 PST",
        dateNote: "会话 09:30:38 开工，制作 21 分 45 秒后交付；目录接入、预览图与验证另计。",
        duration: "21 分 45 秒",
        tokens: "95.17 积分",
        uniquePoint: "深色摄影棚里三层粗金属环层层收拢，半透明球罩下的白色核心从敞开的喷口环透出来；环带按不同速度反向慢转，核心亮度呼吸。",
        sourceLabel: "vibe-demo @mm17798666452",
        href: "works/planetary-engine-diorama/index-workbuddy.html",
        thumb: "works/planetary-engine-diorama/preview/workbuddy-thumb.webp",
        poster: "works/planetary-engine-diorama/preview/workbuddy-stage.webp",
        routeIds: ["planetary-engine-workbuddy"]
      }
    },
    {
      id: "polgrain-pier-fishing",
      workDir: "works/polgrain-pier-fishing",
      variant: {
        id: "workbuddy",
        agent: "WorkBuddy",
        model: "DeepSeek V4.1 Flash 1017 Max",
        date: "2026-11-24 10:12 PST",
        dateNote: "会话 09:31:02 开工，制作 40 分 53 秒后交付；目录接入、预览图与验证另计。",
        duration: "40 分 53 秒",
        tokens: "50.49 积分",
        uniquePoint: "400×260 内部分辨率的像素画布等比放大：五名钓手各自抛竿、看漂、中鱼和搏斗，渔获太小时会被放回水里。港钟一敲，出海的帆船就掉头回港，吊杆起吊卸货，猫在码头上偷鱼。",
        sourceLabel: "3d-prompt.com · NinjaCodex",
        href: "works/polgrain-pier-fishing/index-workbuddy.html",
        thumb: "works/polgrain-pier-fishing/preview/workbuddy-thumb.webp",
        poster: "works/polgrain-pier-fishing/preview/workbuddy-stage.webp",
        routeIds: ["polgrain-pier-workbuddy"]
      }
    },
    {
      id: "golden-gate-voxel",
      workDir: "works/golden-gate-voxel",
      variant: {
        id: "workbuddy",
        agent: "WorkBuddy",
        model: "DeepSeek V4.1 Flash 1017 High",
        date: "2026-11-24 10:26 PST",
        dateNote: "会话 09:55:45 开工，制作 30 分 35 秒后交付；目录接入、预览图与验证另计。",
        duration: "30 分 35 秒",
        tokens: "46.85 积分",
        uniquePoint: "体素搭出的金门大桥跨在真实比例的海湾上，两座橙红桥塔用实例化方块拼出桁架与吊索。滑杆改变时刻、雾浓度和桥面车流，夜里塔顶红灯闪、桥面沿途亮起车灯，东岸城市一层层点亮窗户。",
        sourceLabel: "linux.do @k452b",
        href: "works/golden-gate-voxel/index-workbuddy.html",
        thumb: "works/golden-gate-voxel/preview/workbuddy-thumb.webp",
        poster: "works/golden-gate-voxel/preview/workbuddy-stage.webp",
        routeIds: ["golden-gate-workbuddy"]
      }
    }
  ];
  for (const { id, workDir, variant } of WORKBUDDY_RUNS) {
    const existing = REALIZED_WORKS[id];
    if (existing) {
      existing.variants = [...(existing.variants || []), variant];
      continue;
    }
    REALIZED_WORKS[id] = {
      kind: "scene",
      status: "已实测",
      workDir,
      thumb: variant.thumb,
      showViewerHint: false,
      variants: [variant]
    };
  }

  let WORKS = [];
  let pendingMerged = false;
  function rebuildWorks() {
    const hasPending = Array.isArray(window.CITY_COLLECTION_PENDING);
    const PENDING_WORKS = (window.CITY_COLLECTION_PENDING || []).map((item) => {
      const realized = REALIZED_WORKS[item.id];
      return realized ? Object.assign(asPendingWork(item), realized) : asPendingWork(item);
    });
    // 仅从展示目录撤下重复的「静泊·单块」待测提示词，以及尚未实测的「树脂城市 108」。
    // 「树脂港湾」是已实测并改名的作品（原 works/jingbo），必须保留在目录中。
    // 不删除作品文件、pending 原文或历史资料。
    const CATALOG_WITHDRAWN_IDS = new Set([
      "jingbo-single-v2",
      "resin-city-108-v4"
    ]);

    const nextWorks = EXISTING_WORKS.map((work) => ({
      ...work,
      ...(work.variants ? { variants: work.variants.slice() } : {})
    })).concat(PENDING_WORKS).filter(
      (work) => !CATALOG_WITHDRAWN_IDS.has(work.id)
    );
    // 新增独立作品放在末尾，保留原有目录编号。
    nextWorks.push({
    id: "guimiao-village",
    title: "桂庙新村",
    subtitle: "深圳大学西南侧的旧村复原与翰熙典居更新规划",
    source: "本工作室原创",
    workDir: "works/guimiao-village",
    thumb: "preview/hero-thumb.webp",
    showViewerHint: false,
    prompt: "帮我用blender的方式制作一个深圳大学桂庙新村的高精度数字孪生城市，你可以参考公用数据库\n\n两个时期都做，分图层切换",
    variants: [{
      id: "codex", agent: "Codex", model: "GPT-6.3 Astra Ultra",
      date: "2026-12-13 07:49:00 PST",
      dateNote: "截至 08:22:02，含建模、渲染及查询页验收，不含目录接入。",
      duration: "33 分 02 秒", tokens: "22,546,532", parallelTasks: true,
      tokensNote: "含缓存读取及 3 个子代理",
      uniquePoint: "拖动分界线对照拆迁前的村落与更新规划。按门牌或编号查询楼层、高度和数据依据。模型为街区级复原与规划推演。",
      href: "index.html", sceneHref: "index.html?embed=1",
      poster: "preview/hero-stage.webp"
    }]
  });
  // 目录标题统一为纯中文：覆盖提示词存档里带外文/日文的旧标题。
  const TITLE_OVERRIDES = {
    "harukaze-station": "乡村车站",
    "sakuragaoka-walkable-town": "樱花小镇",
    "stillwater-moonlit-swamp": "月夜沼泽",
    "verdant-dino-island": "恐龙岛",
    "wonderlight-amusement-park": "漂浮游乐园",
    "fresh-coat-graffiti": "涂鸦后院",
    "orbit-65-keyboard": "紧凑机械键盘",
    "windsock-pixel-airfield": "风向带机场"
  };
  for (const work of nextWorks) {
    if (TITLE_OVERRIDES[work.id]) work.title = TITLE_OVERRIDES[work.id];
  }

  // 已有其他模型作品的 Sol 版本。独立复测按每题自己的会话计至首次交付。
  const CODEX_SOL_RUNS = {
    "changqing-apartment": {
      date: "2026-11-24 04:03:37 PST", dateNote: independentRunNote,
      duration: "25 分 36 秒", tokens: "3,103,063",
      uniquePoint: "老榕树穿过三层公寓废墟，气根沿断墙垂下，街面裂缝汇成鱼群游过的水潭。"
    },
    "resin-harbor": {
      date: "2026-11-24 02:17:42 PST", dateNote: independentRunNote, duration: "18 分 28 秒", tokens: "2,845,328",
      uniquePoint: "透明树脂包围着七栋石屋。拖动可从正面、侧面和背面观察海湾小村，也可用滚轮或双指缩放。"
    },
    "hakurei-shrine": {
      date: "2026-11-24 04:04:07 PST", dateNote: independentRunNote,
      duration: "22 分 27 秒", tokens: "3,249,003",
      uniquePoint: "红白本殿立在石砌台地上，穿过鸟居和石板参道就能看见前院。像素灵梦在樱花树旁来回扫地，扫帚会推开地上的花瓣。"
    },
    "fuji-lake": {
      date: "2026-11-24 04:04:08 PST", dateNote: independentRunNote,
      duration: "17 分 38 秒", tokens: "2,090,073",
      uniquePoint: "富士山的雪线在小湖上方展开，樱花沿岸落向水面，栈桥伸进倒影。车辆在围绕底座的道路上循环行驶，树冠、低云和飞鸟都在缓慢移动。"
    },
    "qilou-guangzhou-dusk": {
      date: "2026-11-24 04:04:09 PST", dateNote: independentRunNote,
      duration: "20 分 31 秒", tokens: "2,305,798",
      uniquePoint: "雨后的广州骑楼街角随音乐变换灯光和水面。抬起镜头可以看见晾衣和电线轻轻晃动，街面的水洼倒映灯光，节拍响起时四处一起泛起涟漪。"
    },
    "foodtruck-night-market": {
      date: "2026-11-24 04:04:10 PST", dateNote: independentRunNote,
      duration: "20 分 58 秒", tokens: "2,960,568",
      uniquePoint: "十台餐车在灯笼下排成一条夜市街。主角可以沿街散步，到摊前翻菜单、猜菜价、领取小票；蒸汽和油花冒起，自行车偶尔穿过灯下的地面光斑。"
    },
    "shenzhen-voxel-night-market": {
      date: "2026-11-24 02:17:43 PST", dateNote: independentRunNote, duration: "18 分 35 秒", tokens: "4,478,136",
      uniquePoint: "镜头沿雨后夜市自动巡游，每 30 秒循环。按 C 切换镜头模式，可手动环绕和缩放。"
    },
    "harukaze-station": {
      date: "2026-11-24 04:15:31 PST", dateNote: independentRunNote,
      duration: "21 分 07 秒", tokens: "3,305,152",
      uniquePoint: "双节列车约每 32 秒穿过一次春風駅。车身驶入隧道时从视野消失，道口闸杆和交替闪烁的红灯随列车联动。"
    },
    "ship-in-bottle": {
      date: "2026-11-24 04:15:32 PST", dateNote: independentRunNote,
      duration: "23 分 16 秒", tokens: "3,591,259",
      uniquePoint: "玻璃瓶里的帆船随浪起伏，灯塔的光束扫过海面，鲸鱼跃出水面后重新潜入。"
    },
    "resin-port": {
      date: "2026-11-24 04:21:50 PST", dateNote: independentRunNote,
      duration: "26 分 47 秒", tokens: "3,636,006",
      uniquePoint: "低角度看向树脂港湾，浅岸到深水航道的颜色穿过透明侧壁，水底光斑随波变形。"
    },
    "endless-miniature-street": {
      date: "2026-11-24 04:24:42 PST", dateNote: independentRunNote,
      duration: "38 分 43 秒", tokens: "3,960,075",
      uniquePoint: "配送自行车穿过像素小店，碾过水坑时激起涟漪和水花。湿胎痕逐渐消退，路边落叶随风散开，新的街段随车轮前进接入。"
    },
    "shiosai-shrine": {
      date: "2026-11-24 04:25:09 PST", dateNote: independentRunNote,
      duration: "36 分 32 秒", tokens: "4,128,803",
      uniquePoint: "随着潮位升降，鸟居柱脚逐渐没入水面，又在退潮后露出。神社、五重塔和 4,554 个树冠团块分布在岛上，水中有七条锦鲤，黄昏时岸上亮灯。"
    },
    "tropical-cove-water-block": {
      date: "2026-11-24 04:29:15 PST", dateNote: independentRunNote,
      duration: "25 分 04 秒", tokens: "4,935,983",
      uniquePoint: "镜头推近时，水逐渐注入热带石灰岩海湾。点击水面可激起波纹，划水会留下连续的水迹，也可以换一个随机种子生成另一座岛。"
    },
    "lunar-resin-prompt-v1": {
      date: "2026-11-24 04:36:39 PST", dateNote: independentRunNote,
      duration: "24 分 43 秒", tokens: "2,814,811",
      uniquePoint: "月面湖泊被封在岩层剖面中。转向正面和右侧可以看见湖水与岩壁齐平的切面，转到背面则是封闭的陆地。"
    },
    "windsock-pixel-airfield": {
      date: "2026-11-24 04:38:50 PST", dateNote: independentRunNote,
      duration: "34 分 12 秒", tokens: "7,610,945",
      uniquePoint: "四架飞机在风向带机场分头执行任务。乘客与行李往返接驳，飞机低空通场，跑道被占用时会复飞。"
    },
    "opus-medieval-kingdom": {
      date: "2026-11-24 04:48:42 PST", dateNote: independentRunNote,
      duration: "31 分 41 秒", tokens: "4,837,823",
      uniquePoint: "浅砂岩城墙环抱湖上要塞，赤铜尖顶与书页火焰盾徽呼应。盾徽也出现在城门、旗帜和卫兵服装上，村民沿街走动，卫兵在城内巡逻。"
    },
    "volcano-island-playable": {
      date: "2026-11-24 04:54:20 PST", dateNote: independentRunNote,
      duration: "34 分 57 秒", tokens: "8,825,513",
      uniquePoint: "熔岩入海后结壳，新的陆地逐渐长出。挖沟可以给熔岩改道，降雨能给它降温，也能扑灭木屋的火。",
      sceneHref: "index-sol.html?embed=1"
    },
    "north-atlantic-storm": {
      date: "2026-11-24 02:17:46 PST", dateNote: independentRunNote, duration: "24 分 04 秒", tokens: "3,857,945",
      uniquePoint: "海浪漫过船头，闪电照亮风暴。停手三秒后自动轮播三个机位，操作鼠标或键盘可随时接管镜头。"
    },
    "the-last-carriage": {
      date: "2026-11-24 05:00:08 PST", dateNote: independentRunNote,
      duration: "36 分 56 秒", tokens: "9,876,409",
      uniquePoint: "午夜的万圣节铁路每 12 秒绕行一圈。整列车进入隧道后，站台和乘客悄然变化。"
    },
    "movement-exploded-view": {
      date: "2026-11-24 02:17:45 PST", dateNote: independentRunNote, duration: "15 分 33 秒", tokens: "2,027,503",
      uniquePoint: "腕表机芯沿轴线展开，51 个零件与组件各有一条标注引线，可以逐一辨认。"
    },
  };
  for (const work of nextWorks) {
    const run = CODEX_SOL_RUNS[work.id];
    if (!run) continue;
    work.variants.push({
      id: "codex-sol", agent: "Codex", model: "GPT-6.2-Sol Ultra",
      ...run, href: "index-sol.html", thumb: "preview/sol-thumb.webp", poster: "preview/sol-stage.webp"
    });
  }

  // 同题对照 · Cursor Grok 与 GPT-6.2 Sol High
  const CODEX_GROK_COMPARISON_RUNS = [
    {
      "id": "opus-medieval-kingdom",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 09:14:56 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "30 分 17 秒",
        "tokens": "6822314",
        "uniquePoint": "可以切到庭院和城垛、跟随卫兵并控制吊桥和闸门。夜色下只留下火炬、灯笼和窗光。题面用城堡表达 Claude Opus 5.5，这一版由 Sol High 制作。",
        "sourceLabel": "Tripo Vib3Coded",
        "href": "works/opus-medieval-kingdom/index-sol-high.html",
        "thumb": "works/opus-medieval-kingdom/preview/sol-high-thumb.webp",
        "poster": "works/opus-medieval-kingdom/preview/sol-high-stage.webp"
      }
    },
    {
      "id": "esports-den-diorama",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 09:14:54 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "28 分 44 秒",
        "tokens": "9580258",
        "uniquePoint": "前沿的实体键控制清扫、灯光、窗帘与天气。可点击抽屉，扫地机器人清扫后沿路线返回充电仓。",
        "sourceLabel": "HTML 建模画廊 @2427681280",
        "href": "works/esports-den-diorama/index-sol-high.html",
        "thumb": "works/esports-den-diorama/preview/sol-high-thumb.webp",
        "poster": "works/esports-den-diorama/preview/sol-high-stage.webp"
      }
    },
    {
      "id": "mushroom-firefly-tram",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 09:14:55 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "28 分 11 秒",
        "tokens": "7510298",
        "uniquePoint": "列车进站时可以看见车门、暖黄车厢与站台信号。拖转能看到候车室背面和两侧的彩色蘑菇。",
        "sourceLabel": "HTML 建模画廊 @root",
        "href": "works/mushroom-firefly-tram/index-sol-high.html",
        "thumb": "works/mushroom-firefly-tram/preview/sol-high-thumb.webp",
        "poster": "works/mushroom-firefly-tram/preview/sol-high-stage.webp"
      }
    },
    {
      "id": "tiffany-stained-glass-lamp",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 09:14:54 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "29 分 02 秒",
        "tokens": "7138520",
        "uniquePoint": "可以移动视角看铅线、绿锈和花瓣纹，再抬起灯罩取下一片彩玻璃。也可切换冷调或将整灯拆开。",
        "sourceLabel": "HTML 建模画廊 @santenwong1",
        "href": "works/tiffany-stained-glass-lamp/index-sol-high.html",
        "thumb": "works/tiffany-stained-glass-lamp/preview/sol-high-thumb.webp",
        "poster": "works/tiffany-stained-glass-lamp/preview/sol-high-stage.webp"
      }
    },
    {
      "id": "floating-shrine-star-whale",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 09:17:29 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "24 分 42 秒",
        "tokens": "4994487",
        "uniquePoint": "神殿内有榻榻米、神镜、烛台，岛边分布小鸟居和暖灯。星鲸、鱼群与灯笼给深蓝夜空分出前后层次。",
        "sourceLabel": "HTML 建模画廊 @root",
        "href": "works/floating-shrine-star-whale/index-sol-high.html",
        "thumb": "works/floating-shrine-star-whale/preview/sol-high-thumb.webp",
        "poster": "works/floating-shrine-star-whale/preview/sol-high-stage.webp"
      }
    },
    {
      "id": "dusk-seaside-slope-town",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 09:17:34 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "23 分 53 秒",
        "tokens": "5525462",
        "uniquePoint": "屋间电线、开着的咖啡馆、沿岸小船和晃晃的布帘把坡道连成一条能走通的街。水面随镜头和夕阳改变亮斑。",
        "sourceLabel": "HTML 建模画廊 @root",
        "href": "works/dusk-seaside-slope-town/index-sol-high.html",
        "thumb": "works/dusk-seaside-slope-town/preview/sol-high-thumb.webp",
        "poster": "works/dusk-seaside-slope-town/preview/sol-high-stage.webp"
      }
    },
    {
      "id": "cherry-basketball-court",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 09:21:11 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "20 分 01 秒",
        "tokens": "4209641",
        "uniquePoint": "边线、织网、长凳和木纹镶边组成一座完整的沙盘。投篮和飘落的花瓣在转到篮板侧时也可见。",
        "sourceLabel": "HTML 建模画廊 @stheorysis",
        "href": "works/cherry-basketball-court/index-sol-high.html",
        "thumb": "works/cherry-basketball-court/preview/sol-high-thumb.webp",
        "poster": "works/cherry-basketball-court/preview/sol-high-stage.webp"
      }
    },
    {
      "id": "orbit-65-keyboard",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 09:25:00 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "19 分 21 秒",
        "tokens": "3845986",
        "uniquePoint": "鼠标点键帽有下压和回弹，外壳颜色、键帽主题和背景灯可以组合。拆开后能绕到侧面观察定位板和轴体。",
        "sourceLabel": "HTML 建模画廊 @shenyubo800",
        "href": "works/orbit-65-keyboard/index-sol-high.html",
        "thumb": "works/orbit-65-keyboard/preview/sol-high-thumb.webp",
        "poster": "works/orbit-65-keyboard/preview/sol-high-stage.webp"
      }
    },
    {
      "id": "taishan-cloud-sunrise",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 09:41:23 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "22 分 45 秒",
        "tokens": "2984132",
        "uniquePoint": "从侧面可看到云遮住的低峰和松林。方台侧壁露出岩石、土层和云海断面，远处有掠过的飞鸟。",
        "sourceLabel": "HTML 建模画廊 @api_272",
        "href": "works/taishan-cloud-sunrise/index-sol-high.html",
        "thumb": "works/taishan-cloud-sunrise/preview/sol-high-thumb.webp",
        "poster": "works/taishan-cloud-sunrise/preview/sol-high-stage.webp"
      }
    },
    {
      "id": "bakery-window-treats",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 09:41:39 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "22 分 14 秒",
        "tokens": "6997880",
        "uniquePoint": "糖霜逐段换色，马卡龙从上方落到柜台并弹回，暖光让糖粉和水果表面亮起来。斜转可看见橱窗的厚侧壁。",
        "sourceLabel": "TwinBuild Lab",
        "href": "works/bakery-window-treats/index-sol-high.html",
        "thumb": "works/bakery-window-treats/preview/sol-high-thumb.webp",
        "poster": "works/bakery-window-treats/preview/sol-high-stage.webp"
      }
    },
    {
      "id": "cactus-glass-terrarium",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 09:42:21 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "14 分 35 秒",
        "tokens": "4463995",
        "uniquePoint": "三朵花按顺序弹开，花色随循环变化，细小的花粉在光下散开。玻璃边缘和土面小石保留清楚的层次。",
        "sourceLabel": "TwinBuild Lab",
        "href": "works/cactus-glass-terrarium/index-sol-high.html",
        "thumb": "works/cactus-glass-terrarium/preview/sol-high-thumb.webp",
        "poster": "works/cactus-glass-terrarium/preview/sol-high-stage.webp"
      }
    },
    {
      "id": "bathtub-rubber-duck",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 09:43:14 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "18 分 05 秒",
        "tokens": "2776987",
        "uniquePoint": "缸底可见排水口和斑驳水光，龙头、肥皂和彩虹泡泡保留玩具的尺度。水会在水绿、蜜桃和淡紫间过渡。",
        "sourceLabel": "TwinBuild Lab",
        "href": "works/bathtub-rubber-duck/index-sol-high.html",
        "thumb": "works/bathtub-rubber-duck/preview/sol-high-thumb.webp",
        "poster": "works/bathtub-rubber-duck/preview/sol-high-stage.webp"
      }
    },
    {
      "id": "peach-tree-shake-drop",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 09:43:51 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "14 分 43 秒",
        "tokens": "2101127",
        "uniquePoint": "果子滚向旁边的小盘，花瓣和叶片随树冠一起弹起。下一轮会长出不同颜色的果实。",
        "sourceLabel": "TwinBuild Lab",
        "href": "works/peach-tree-shake-drop/index-sol-high.html",
        "thumb": "works/peach-tree-shake-drop/preview/sol-high-thumb.webp",
        "poster": "works/peach-tree-shake-drop/preview/sol-high-stage.webp"
      }
    },
    {
      "id": "storm-cloud-in-a-jar",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 09:44:06 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "21 分 57 秒",
        "tokens": "4036286",
        "uniquePoint": "罐中依次出现晶亮雨滴、闪电、彩虹和雪。小丘上的雨水汇进池塘，厚玻璃边沿随镜头变化。",
        "sourceLabel": "TwinBuild Lab",
        "href": "works/storm-cloud-in-a-jar/index-sol-high.html",
        "thumb": "works/storm-cloud-in-a-jar/preview/sol-high-thumb.webp",
        "poster": "works/storm-cloud-in-a-jar/preview/sol-high-stage.webp"
      }
    },
    {
      "id": "glass-marble-run",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 09:44:30 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "17 分 19 秒",
        "tokens": "3050798",
        "uniquePoint": "轨道的粉彩颜色跟着弹珠循环变化。翻板和入碗的时候能看到滚珠走向、折光和碎亮点。",
        "sourceLabel": "TwinBuild Lab",
        "href": "works/glass-marble-run/index-sol-high.html",
        "thumb": "works/glass-marble-run/preview/sol-high-thumb.webp",
        "poster": "works/glass-marble-run/preview/sol-high-stage.webp"
      }
    },
    {
      "id": "crystal-chandelier-burst",
      "variant": {
        "id": "codex-sol-high",
        "agent": "Codex",
        "model": "GPT-6.2-Sol High",
        "date": "2026-11-24 09:45:24 PST",
        "dateNote": "独立制作会话开工至交付。目录接入另计。",
        "duration": "17 分 21 秒",
        "tokens": "3511751",
        "uniquePoint": "水晶坠分批挂上并轻轻回弹，细链和切面绕着同一套黄铜骨架摆动。拨动后可从侧面追踪一串坠子。",
        "sourceLabel": "TwinBuild Lab",
        "href": "works/crystal-chandelier-burst/index-sol-high.html",
        "thumb": "works/crystal-chandelier-burst/preview/sol-high-thumb.webp",
        "poster": "works/crystal-chandelier-burst/preview/sol-high-stage.webp"
      }
    }
  ];
  for (const { id, variant } of CODEX_GROK_COMPARISON_RUNS) {
    const work = nextWorks.find((item) => item.id === id);
    if (!work) continue;
    work.variants.push(variant);
    work.sourceLabel ||= variant.sourceLabel;
  }
  // 同题对照数据结束

  // Grok Bot 独立复测。只追加变体，不覆盖已有 Cursor / Sol High 文件与条目。
  const GROK_BOT_RUNS = [
    {
      id: "tiffany-stained-glass-lamp",
      variant: {
        id: "grok-bot",
        agent: "Grok Bot",
        model: "Grok Bot",
        date: "2026-11-24 09:48:07 PST",
        dateNote: "洛杉矶时间 09:48:07 至 10:05:38 为作品制作。目录接入不计入。Token 未记录，不估算。",
        duration: "17 分 31 秒",
        tokens: "未记录",
        uniquePoint: "灯亮时彩色光斑落在桌面，远景更容易看到花卉与叶茎。可拉绳开关调光、抬起灯罩取片、分解灯体，并切换原色、冷调和琥珀。",
        sourceLabel: "HTML 建模画廊 @santenwong1",
        href: "works/tiffany-stained-glass-lamp/index-grok-bot.html",
        thumb: "works/tiffany-stained-glass-lamp/preview/grok-bot-thumb.webp",
        poster: "works/tiffany-stained-glass-lamp/preview/grok-bot-stage.webp",
        routeIds: ["tiffany-stained-glass-lamp-grok-bot"]
      }
    },
    {
      id: "esports-den-diorama",
      variant: {
        id: "grok-bot",
        agent: "Grok Bot",
        model: "Grok Bot",
        date: "2026-11-24 09:49:40 PST",
        dateNote: "洛杉矶时间 09:49:40 至 10:12:42 为作品制作。目录接入不计入。Token 未记录，不估算。",
        duration: "23 分 2 秒",
        tokens: "未记录",
        uniquePoint: "底座前方四个实体按键控制清扫、灯光、窗帘与天气，无悬浮界面。可拖转缩放，并点击床头柜抽屉。",
        sourceLabel: "HTML 建模画廊 @2427681280",
        href: "works/esports-den-diorama/index-grok-bot.html",
        thumb: "works/esports-den-diorama/preview/grok-bot-thumb.webp",
        poster: "works/esports-den-diorama/preview/grok-bot-stage.webp",
        routeIds: ["esports-den-diorama-grok-bot"]
      }
    }
  ];
  for (const { id, variant } of GROK_BOT_RUNS) {
    const work = nextWorks.find((item) => item.id === id);
    if (!work) continue;
    work.variants.push(variant);
    work.sourceLabel ||= variant.sourceLabel;
  }

  // 同题换工具复测：ZCode 桌面端 GLM-5.4 High。只追加变体，不覆盖已有文件与条目。
  const ZCODE_GLM54_HIGH_RUNS = [
    {
      id: "qilou-guangzhou-dusk",
      variant: {
        id: "zcode",
        agent: "ZCode",
        model: "GLM-5.4 High",
        date: "2026-11-26 06:54:05 PST",
        dateNote: "独立会话 06:54:05 开工、10:30:31 交付，中途由用户发送「继续」续做一轮；12 次请求超时合计 1 小时 53 分 38 秒、未产生操作，不计入耗时。目录接入另计。",
        duration: "1 小时 38 分 29 秒（有效执行）",
        tokens: "29,986,200",
        uniquePoint: "打开即随内置演示曲的节拍律动，点底座播放键后切到真实的 Web Audio 分析；四处镜面积水映出整排拱廊的暖光，节拍落下时水洼泛起涟漪。",
        sourceLabel: "HTML 建模画廊 @CRF2004",
        href: "works/guangzhou-arcade/index-zcode.html",
        thumb: "works/guangzhou-arcade/preview/zcode-thumb.webp",
        poster: "works/guangzhou-arcade/preview/zcode-stage.webp",
        routeIds: ["guangzhou-arcade-zcode"]
      }
    },
    {
      id: "north-pole-village",
      variant: {
        id: "zcode",
        agent: "ZCode",
        model: "GLM-5.4 High",
        date: "2026-11-26 06:55:09 PST",
        dateNote: "独立会话 06:55:09 开工、18:11:54 交付；10 次请求超时合计 1 小时 51 分 51 秒、等待清理命令授权 8 小时 19 分 02 秒，均未产生操作，不计入耗时。目录接入另计。",
        duration: "1 小时 05 分 52 秒（有效执行）",
        tokens: "17,420,498",
        uniquePoint: "等距小戏台一直在做事：小人沿雪路走动、有人在冰面滑行、玩具工往返搬运礼物，烟囱冒烟、钟楼走针；4 秒无人操作镜头自己缓慢旋转，拉远是一座带木底座的圆岛。",
        href: "works/north-pole-village/index-zcode.html",
        thumb: "works/north-pole-village/preview/zcode-thumb.webp",
        poster: "works/north-pole-village/preview/zcode-stage.webp",
        routeIds: ["north-pole-village-zcode"]
      }
    },
    {
      id: "stillwater-moonlit-swamp",
      variant: {
        id: "zcode",
        agent: "ZCode",
        model: "GLM-5.4 High",
        date: "2026-11-26 06:54:15 PST",
        dateNote: "独立会话 06:54:15 开工、18:19:00 交付；4 次请求超时合计 27 分 12 秒、等待截图与清理命令授权 5 小时 48 分 36 秒，均未产生操作，不计入耗时。目录接入另计。",
        duration: "5 小时 08 分 57 秒（有效执行）",
        tokens: "129,728,059",
        uniquePoint: "水面是主角：月光在小艇前方铺成一条断续的光路，船灯的暖光在船尾拖出倒影。镜头在八个长镜头之间缓慢切换，拖拽可以环顾四周，按 P 进入摄影模式。",
        sourceLabel: "Tripo YouWare",
        href: "works/stillwater-moonlit-swamp/index-zcode.html",
        thumb: "works/stillwater-moonlit-swamp/preview/zcode-thumb.webp",
        poster: "works/stillwater-moonlit-swamp/preview/zcode-stage.webp",
        routeIds: ["stillwater-moonlit-swamp-zcode"]
      }
    }
  ];
  for (const { id, variant } of ZCODE_GLM54_HIGH_RUNS) {
    const work = nextWorks.find((item) => item.id === id);
    if (!work) continue;
    work.variants.push(variant);
    work.sourceLabel ||= variant.sourceLabel;
  }
    WORKS = nextWorks;
    if (hasPending) pendingMerged = true;
  }
  rebuildWorks();

  const $ = (selector, root = document) => root.querySelector(selector);

  const list = $("#collection-list");
  // 左上角分栏的「微缩」计数取目录总数，待测数据按需加载前沿用页面标注的完整数量。
  if (pendingMerged || !list.dataset.total) list.dataset.total = String(WORKS.length);
  const empty = $("#empty");
  const search = $("#search");
  const searchClear = $("#search-clear");
  const searchStatus = $("#search-status");
  const filterControls = ["category", "model"].map((key) => ({
    key,
    name: key === "category" ? "分类" : "模型",
    button: $(`#${key}-filter`),
    label: $(`#${key}-filter-label`),
    menu: $(`#${key}-filter-menu`)
  }));
  const viewer = $("#viewer");
  const panesEl = $("#panes");
  const pendingStage = $("#pending-stage");
  const viewerHint = $("#viewer-hint");
  const toast = $("#toast");
  const titleEl = $("#work-title");
  const factSource = $("#fact-source");
  const factProvenanceRow = $("#fact-provenance-row");
  const factProvenance = $("#fact-provenance");
  const factsSingle = $("#facts-single");
  const factModel = $("#fact-model");
  const factAgent = $("#fact-agent");
  const factAgentRow = $("#fact-agent-row");
  const factModelNote = $("#fact-model-note");
  const factDuration = $("#fact-duration");
  const factDurationNote = $("#fact-duration-note");
  const factTokens = $("#fact-tokens");
  const factTokensNote = $("#fact-tokens-note");
  const modelCompare = $("#model-compare");
  const modelTableBody = $("#model-table-body");
  const promptText = $("#prompt-text");
  const copyButton = $("#copy-prompt");

  let currentId = null;
  let selectedVariantIds = [];       // 按作品内版本顺序排列，第一个是主版本
  let section = "miniature";
  const filters = {
    miniature: { placeholder: search.placeholder, query: "", model: "" },
    video: { placeholder: "搜索片名、风格或作者", query: "", model: "", category: "" },
    image: { placeholder: "搜索海报或提示词", query: "", model: "", category: "" }
  };
  const sectionWorks = () => {
    if (section === "video") return window.CITY_COLLECTION_VIDEOS || [];
    if (section === "image") return window.CITY_IMAGE_GROUPS || [];
    return WORKS;
  };
  let copyTimer = 0;

  const pad = (value) => String(value).padStart(2, "0");
  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);

  const MODEL_CHECKBOX_NAME = "work-model";

  const workVariants = (work) =>
    work && Array.isArray(work.variants) && work.variants.length ? work.variants : null;

  const isPromptOnly = (work) => {
    if (!work || work.kind === "prompt-only") return true;
    if (work.href) return false;
    return !(workVariants(work) || []).some((item) => item.href);
  };

  function resolveAsset(work, relative, revision) {
    const value = relative || "";
    if (!value) return "";
    const base = work && work.workDir ? String(work.workDir).replace(/\/$/, "") : "";
    const resolved = !base || /^(?:https?:|data:|\/|works\/)/i.test(value) ? value : `${base}/${value}`;
    if (!revision) return resolved;
    const url = new URL(resolved, document.baseURI);
    url.searchParams.set("v", revision);
    return url.href;
  }

  function findVariant(work, variantId) {
    const variants = workVariants(work);
    if (!variants) return null;
    return variants.find((item) => item.id === variantId)
      || variants.find((item) => /^GPT(?:[-\s]|$)/i.test(item.model))
      || variants[0];
  }

  // 默认版本（有 GPT 用 GPT）排在最前，其余保持数据顺序。
  function orderedVariants(work) {
    const variants = workVariants(work) || [];
    const primary = findVariant(work, "");
    if (!primary || variants.length < 2) return variants.slice();
    return [primary, ...variants.filter((variant) => variant !== primary)];
  }

  // 默认勾选的版本：只要有多个版本就全部勾上，打开作品即可看到并排对比。
  // 单版本作品保持原样。左栏模型筛选只管列表，不影响勾选。
  // 版本很多时只勾前 DEFAULT_COMPARE_MAX 个不同版本；展台同屏显示 3 个，
  // 勾选更多时可在展台内纵向滚动。
  const DEFAULT_COMPARE_MAX = 4;
  function defaultVariantIds(work) {
    const variants = orderedVariants(work);
    const ids = [];
    for (const variant of variants) {
      if (ids.includes(variant.id)) continue;
      ids.push(variant.id);
      if (ids.length >= DEFAULT_COMPARE_MAX) break;
    }
    return ids.length ? ids : [findVariant(work, "")?.id].filter(Boolean);
  }

  // 模型名末尾的推理档位拆出来单独成列，例如「DeepSeek V4.1 Flash 1017 Max」→ 名称 + Max。
  const EFFORT_WORDS = new Set(["Minimal", "Low", "Medium", "High", "Extra", "Ultra", "Max", "Fast", "Pro"]);
  function splitModelName(value) {
    const words = String(value || "").trim().split(/\s+/).filter(Boolean);
    const effort = [];
    while (words.length > 1 && EFFORT_WORDS.has(words[words.length - 1])) {
      effort.unshift(words.pop());
    }
    return { name: words.join(" "), effort: effort.join(" ") };
  }

  const assetRevision = (variant) => variant?.agent === "Codex" ? variant.assetRevision || variant.date : undefined;

  function variantThumb(work, variant) {
    const original = !variant || variant === work.variants[0];
    return resolveAsset(work, variant?.thumb || (original && work.thumb) || variant?.poster, assetRevision(variant));
  }

  function displayWork(work, variantId) {
    if (!work) return work;
    const variant = findVariant(work, variantId);
    if (!variant) {
      return Object.assign({}, work, {
        thumb: resolveAsset(work, work.thumb),
        href: resolveAsset(work, work.href),
        sceneHref: resolveAsset(work, work.sceneHref || work.href),
        poster: resolveAsset(work, work.poster),
        variantId: "",
        sceneKey: work.id
      });
    }
    return {
      id: work.id,
      title: work.title,
      subtitle: work.subtitle,
      uniquePoint: variant.uniquePoint,
      source: variant.source || work.source,
      sourceLabel: variant.sourceLabel || variant.source || work.sourceLabel,
      sourceUrl: variant.sourceUrl || work.sourceUrl || "",
      prompt: variant.prompt || work.prompt,
      thumb: variantThumb(work, variant),
      model: variant.model || "",
      agent: variant.agent || "",
      duration: variant.duration || "",
      tokens: variant.tokens ?? "",
      href: resolveAsset(work, variant.href),
      sceneHref: resolveAsset(work, variant.sceneHref || work.sceneHref || variant.href, assetRevision(variant)),
      poster: resolveAsset(work, variant.poster, assetRevision(variant)),
      variantId: variant.id,
      variantLabel: variant.label || variant.model || "",
      kind: work.kind,
      status: work.status,
      showViewerHint: work.showViewerHint,
      promptProvenance: work.promptProvenance,
      modelClaimed: work.modelClaimed,
      date: variant.date || work.date,
      dateNote: variant.dateNote || work.dateNote,
      sceneKey: `${work.id}::${variant.id}`
    };
  }

  function currentWork() {
    return WORKS.find((work) => work.id === currentId) || WORKS[0];
  }

  function current() {
    return displayWork(currentWork(), selectedVariantIds[0] || "");
  }

  // ── 下载当前场景的代码 ────────────────────────────────────
  // 部署到网站（http/https）时直接 fetch 场景文件；
  // 双击 file:// 打开时浏览器不允许读取其它本地文件，改为让用户选择一次项目文件夹，
  // 通过 File System Access API 读取，句柄记在 IndexedDB 里，后续点击不再重复选择。
  const DOWNLOAD_DB = "prompt-eval-downloads";
  const DOWNLOAD_STORE = "handles";
  let downloadRoot = null;
  let toastTimer = 0;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, 4200);
  }

  function sceneFileName(work, display) {
    const parts = [work.title, display.model || display.variantId || ""].filter(Boolean);
    return `${parts.join("-")}.html`.replace(/[\\/:*?"<>|]/g, "-");
  }

  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function scenePathSegments(href) {
    return String(href || "")
      .split(/[?#]/)[0]
      .split("/")
      .filter(Boolean);
  }

  function openDownloadDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DOWNLOAD_DB, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(DOWNLOAD_STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function readStoredRoot() {
    try {
      const db = await openDownloadDb();
      return await new Promise((resolve) => {
        const request = db.transaction(DOWNLOAD_STORE, "readonly").objectStore(DOWNLOAD_STORE).get("root");
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => resolve(null);
      });
    } catch (error) {
      return null;
    }
  }

  async function storeRoot(handle) {
    try {
      const db = await openDownloadDb();
      await new Promise((resolve) => {
        const tx = db.transaction(DOWNLOAD_STORE, "readwrite");
        tx.objectStore(DOWNLOAD_STORE).put(handle, "root");
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch (error) {
      /* 存不下就只在本次会话里复用 */
    }
  }

  async function ensureDownloadRoot() {
    if (downloadRoot) return downloadRoot;
    if (!window.showDirectoryPicker) {
      throw new Error("当前浏览器不支持本地下载；用本地服务器打开目录后再试。");
    }
    let handle = await readStoredRoot();
    if (handle) {
      try {
        const options = { mode: "read" };
        const state = (await handle.queryPermission(options)) || "prompt";
        if (state === "denied") handle = null;
        else if (state !== "granted" && (await handle.requestPermission(options)) !== "granted") handle = null;
      } catch (error) {
        handle = null;
      }
    }
    if (!handle) {
      showToast("首次下载：请选择项目文件夹（或其中的 works/ 子文件夹，勿选 Documents 根目录）");
      handle = await window.showDirectoryPicker({ id: "prompt-eval", mode: "read" });
    }
    let valid = handle.name === "works";
    if (!valid) {
      try {
        await handle.getDirectoryHandle("works");
        valid = true;
      } catch (error) {
        valid = false;
      }
    }
    if (!valid) {
      throw new Error("请选择包含 目录.html 和 works/ 的项目文件夹");
    }
    await storeRoot(handle);
    downloadRoot = handle;
    return handle;
  }

  async function readSceneFile(href) {
    const segments = scenePathSegments(href);
    if (!segments.length) throw new Error("没有可下载的场景文件");
    const name = segments.pop();
    let directory = await ensureDownloadRoot();
    if (directory.name === "works" && segments[0] === "works") {
      segments.shift();
    }
    for (const segment of segments) {
      directory = await directory.getDirectoryHandle(segment);
    }
    const file = await directory.getFileHandle(name);
    return file.getFile();
  }

  async function downloadScene(button) {
    const href = button && button.dataset.href;
    const name = button && button.dataset.name;
    if (!href || !name || button.disabled) return;
    button.disabled = true;
    try {
      let blob;
      if (location.protocol === "file:") {
        blob = await readSceneFile(href);
      } else {
        const response = await fetch(href, { cache: "no-store" });
        if (!response.ok) throw new Error(`读取场景失败（${response.status}）`);
        blob = await response.blob();
      }
      saveBlob(blob, name);
      showToast(`已下载 ${name}`);
    } catch (error) {
      if (error && error.name === "AbortError") return;
      showToast((error && error.message) || "下载失败，请重试");
    } finally {
      button.disabled = false;
    }
  }

  function buildRouteMap(works) {
    const map = Object.create(null);
    for (const work of works) {
      for (const variant of workVariants(work) || []) {
        map[`${work.id}:${variant.id}`] = { id: work.id, variantId: variant.id };
        map[`${work.id}/${variant.id}`] = { id: work.id, variantId: variant.id };
        for (const alias of variant.routeIds || []) map[alias] = { id: work.id, variantId: variant.id };
      }
      // 作品主地址始终打开当前默认版；版本专属别名仍保留原来的目标。
      map[work.id] = map[work.routeId || work.id] = { id: work.id, variantId: "" };
    }
    return map;
  }

  const ROUTE_MAP = buildRouteMap(WORKS);

  // 支持 #作品:版本1,版本2 的多选地址；旧版 #作品:版本 与别名保持原样。
  function parseRoute(hash) {
    const raw = String(hash || "").replace(/^#/, "");
    if (!raw) return { id: "", variantIds: [] };
    const direct = ROUTE_MAP[raw];
    if (direct) return { id: direct.id, variantIds: direct.variantId ? [direct.variantId] : [] };
    const match = raw.match(/^([^:/]+)[:/](.+)$/);
    if (match) {
      const work = WORKS.find((item) => item.id === match[1] || item.routeId === match[1]);
      if (work) {
        const ids = [];
        for (const token of match[2].split(/[,+]/).map((item) => item.trim()).filter(Boolean)) {
          const route = ROUTE_MAP[`${work.id}:${token}`] || ROUTE_MAP[`${work.id}/${token}`] || ROUTE_MAP[token];
          if (route && route.id === work.id && route.variantId && !ids.includes(route.variantId)) {
            ids.push(route.variantId);
          }
        }
        if (ids.length) return { id: work.id, variantIds: ids };
      }
    }
    return { id: raw, variantIds: [] };
  }

  function routeHash(work, variantIds) {
    if (!work) return "#";
    const base = work.routeId || work.id;
    const ids = (variantIds || []).filter(Boolean);
    if (!ids.length) return `#${base}`;
    if (ids.length === 1) {
      const variant = findVariant(work, ids[0]);
      if (!variant || workVariants(work)?.length === 1) return `#${base}`;
      const alias = variant.routeIds?.find((id) => id !== base && id !== work.id);
      return alias ? `#${alias}` : `#${work.id}:${variant.id}`;
    }
    return `#${base}:${ids.join(",")}`;
  }

  function workModelNames(work) {
    const names = new Set();
    for (const variant of workVariants(work) || (section !== "miniature" ? [work] : [])) {
      // 筛选只按模型本身，推理强度已经在右栏表格单独成列。
      const name = splitModelName(variant.model).name.trim();
      if (name) names.add(name);
    }
    return [...names];
  }

  // 每个菜单的数量只受另一项筛选和搜索词影响，多模型作品在同一选项下只计一次。
  function renderFilter({ key, name, button, label, menu }, results) {
    const categorized = section !== "miniature";
    const works = sectionWorks();
    button.hidden = key === "category" ? !categorized : section === "image" && new Set(works.flatMap(workModelNames)).size < 2;
    if (button.hidden) return;
    const state = filters[section];
    const counts = new Map();
    const values = key === "category" ? (work) => [work.category] : workModelNames;
    for (const work of sectionWorks()) {
      for (const value of values(work)) counts.set(value, 0);
    }
    for (const work of results) {
      for (const value of values(work)) counts.set(value, counts.get(value) + 1);
    }
    const options = [...counts].map(([value, count]) => ({ value, label: value, count }));
    if (key === "model") options.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "zh-CN"));
    options.unshift({ value: "", label: categorized ? "全部" + name : "全部", count: results.length });
    const active = options.find((item) => item.value === state[key]) || options[0];
    button.value = active.value;
    label.textContent = active.label;
    button.setAttribute("aria-label", `按${name}筛选，当前${active.label}`);
    button.title = `按${name}筛选：${active.label}`;
    button.classList.toggle("is-filtering", Boolean(active.value));
    menu.innerHTML = options
      .map((item) => `
        <button class="model-option" type="button" role="option" data-${key}="${escapeHtml(item.value)}" aria-selected="${item.value === active.value}">
          <span class="model-option-label">${escapeHtml(item.label)}</span>
          <span class="model-option-count">${item.count}</span>
          <svg class="model-option-check" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3.6 8.4 2.9 2.9 6-6.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>`)
      .join("");
  }

  function matches(work, query) {
    if (!query) return true;
    if (section === "image") return Boolean(work.match(query));
    if (section === "video") {
      const fields = [work, ...(workVariants(work) || [])].flatMap((item) => [
        item.id, item.title, item.subtitle, item.edition, item.label, item.model, item.agent,
        item.source, item.sourceLabel, item.category, item.keywords, ...(item.promptHighlights || [])
      ]);
      return fields.some((field) => field?.toLowerCase().includes(query));
    }
    const variantText = (workVariants(work) || [])
      .map((item) => [item.label, item.model, item.agent, item.uniquePoint].filter(Boolean).join(" "))
      .join(" ");
    const haystack = [
      work.title,
      work.subtitle,
      work.source,
      work.sourceLabel,
      work.model,
      work.agent,
      variantText,
      work.promptProvenance,
      work.uniquePoint,
      work.status,
      work.id
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  }

  function renderList(followFilter = false) {
    const query = search.value.trim().toLowerCase();
    const { category, model } = filters[section];
    const inCategory = (work) => !category || work.category === category;
    const hasModel = (work) => !model || workModelNames(work).includes(model);
    const results = sectionWorks().filter((work) => matches(work, query));
    const visible = results.filter(inCategory).filter(hasModel);
    for (const control of filterControls) {
      const options = section !== "miniature"
        ? results.filter(control.key === "category" ? hasModel : inCategory)
        : WORKS;
      renderFilter(control, options);
    }
    empty.hidden = visible.length !== 0;
    if (section === "image") {
      searchStatus.textContent = visible.length ? `找到 ${visible.length} 组图像` : "没有找到匹配的图像";
      document.dispatchEvent(new CustomEvent("imagefilter", { detail: { visible, query, followFilter } }));
      return;
    }
    if (section === "video") {
      searchStatus.textContent = visible.length ? `找到 ${visible.length} 条视频` : "没有找到匹配的视频";
      document.dispatchEvent(new CustomEvent("videofilter", { detail: { visible, query, followFilter } }));
      return;
    }

    list.innerHTML = visible
      .map((work) => {
        const index = WORKS.indexOf(work) + 1;
        const pending = isPromptOnly(work);
        // 列表缩略图始终用默认版本；模型筛选只管列表，不换缩略图。
        const defaultThumb = variantThumb(work, findVariant(work));
        const thumb = work.id === currentId ? variantThumb(work, findVariant(work, selectedVariantIds[0] || "")) : defaultThumb;
        const thumbContent = pending
          ? `<span class="card-thumb-label">待实测</span>`
          : `<img data-src="${escapeHtml(thumb)}" data-default-src="${escapeHtml(defaultThumb)}" alt="" width="520" height="390" decoding="async">${window.PromptThumbLoader ? window.PromptThumbLoader.loadingMarkup : ""}`;
        const cardLabel = [pad(index), work.title, work.subtitle, pending ? "待实测" : ""]
          .filter(Boolean)
          .join("，");
        return `
          <button class="card${pending ? " is-pending" : ""}" type="button" data-id="${escapeHtml(work.id)}" aria-label="${escapeHtml(cardLabel)}" aria-pressed="${work.id === currentId}">
            <span class="card-thumb${pending ? " is-placeholder" : ""}"${pending ? "" : ' data-preview-state="loading"'} aria-hidden="true">
              ${thumbContent}
              <span class="card-no">${pad(index)}</span>
            </span>
            <span class="card-body">
              <span class="card-title">${escapeHtml(work.title)}</span>
            </span>
          </button>`;
      })
      .join("");

    window.PromptThumbLoader?.observeList(list);

    list.hidden = visible.length === 0;
    const filtering = Boolean(query || model);
    searchStatus.textContent = filtering
      ? visible.length
        ? `找到 ${visible.length} 件收藏`
        : "没有找到匹配的收藏"
      : `共 ${WORKS.length} 件收藏`;
  }

  // ── 中间展台：一个 3:4 竖版画布，同屏最多三条等高横条，超出可滚动 ──
  // 每条是一份独立场景（模型 + 提示词相同，实现不同），画布左上角标出模型名，
  // 右上角是该场景自己的下载与新窗口打开。场景数据相同就复用节点，不会重新加载。
  // 让封面和操作区先绘制，错开多个 iframe 的脚本解析与 WebGL 初始化。
  // 被切走的场景在入队、加载和就绪三个阶段均可取消，慢请求也不会阻塞后续作品。
  const sceneQueue = new Set();
  let startingScene = null;
  let sceneFrame = 0;
  function startNextScene() {
    if (startingScene || sceneFrame || !sceneQueue.size) return;
    sceneFrame = requestAnimationFrame(() => {
      sceneFrame = requestAnimationFrame(() => {
        sceneFrame = 0;
        for (const job of sceneQueue) {
          sceneQueue.delete(job);
          if (!job.pane.isConnected) continue;
          startingScene = job;
          job.start();
          break;
        }
      });
    });
  }

  function createPane(display) {
    const pane = document.createElement("div");
    pane.className = "pane";
    pane.dataset.key = display.sceneKey || display.href;

    const poster = document.createElement("img");
    poster.className = "pane-poster";
    poster.alt = "";
    poster.decoding = "async";

    const loading = document.createElement("div");
    loading.className = "pane-loading";
    loading.innerHTML = '<span class="spinner" aria-hidden="true"></span><span>正在搭建微缩场景</span>';

    const scene = document.createElement("iframe");
    scene.className = "pane-scene";
    scene.title = `${display.title}微缩场景`;
    scene.allow = "fullscreen *";
    scene.setAttribute("allowfullscreen", "");
    scene.loading = "eager";

    // 画布上只放纯文本：第一行模型，第二行 Agent，不遮挡场景又不加圆角容器。
    const label = document.createElement("span");
    label.className = "pane-tag";
    const labelModel = document.createElement("span");
    labelModel.className = "pane-tag-model";
    labelModel.textContent = display.model || "未记录";
    const labelAgent = document.createElement("span");
    labelAgent.className = "pane-tag-agent";
    labelAgent.textContent = display.agent || "未记录";
    label.append(labelModel);
    if (String(display.agent || "").toLowerCase() !== String(display.model || "").toLowerCase()) {
      label.append(labelAgent);
    }

    const actions = document.createElement("div");
    actions.className = "pane-actions";
    actions.innerHTML = `
      <button class="pane-action" type="button" data-action="download" title="下载当前场景的 HTML 代码" aria-label="下载当前场景的 HTML 代码">
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2.5v7.2M5.2 7l2.8 2.8L10.8 7M3 11.4v1.1c0 .6.5 1.1 1.1 1.1h7.8c.6 0 1.1-.5 1.1-1.1v-1.1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <a class="pane-action" data-action="open" target="_blank" rel="noopener" title="在新窗口打开场景" aria-label="在新窗口打开场景">
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M5 11 11 5M6.2 5H11v4.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </a>`;

    pane.append(poster, loading, label, actions);

    poster.src = display.poster;
    poster.alt = display.uniquePoint || `${display.title}微缩场景预览`;
    if (/railroad-world-voxel|stillwater-moonlit-swamp\/index-zcode/.test(display.href || "")) {
      pane.dataset.offsetActions = "1";      // 场景自带顶部标题与按钮，操作下移让开
    }
    if (/north-pole-village\/index-zcode/.test(display.href || "")) {
      pane.dataset.offsetTag = "1";          // 场景自带左上角标题，对照时模型名下移让开
    }

    const downloadBtn = actions.querySelector('[data-action="download"]');
    const openLink = actions.querySelector('[data-action="open"]');
    openLink.href = display.href;
    downloadBtn.dataset.href = display.href;
    downloadBtn.dataset.name = sceneFileName({ title: display.title }, display);

    let readyTimer = 0;
    let watchdog = 0;
    const release = () => {
      if (startingScene !== job) return;
      clearTimeout(watchdog);
      startingScene = null;
      startNextScene();
    };
    const job = {
      pane,
      start() {
        watchdog = setTimeout(release, 3000);
        scene.src = display.sceneHref || display.href;
        pane.insertBefore(scene, loading);
      }
    };
    const ready = () => {
      release();
      readyTimer = window.setTimeout(() => {
        if (pane.isConnected) pane.classList.add("is-ready");
      }, 420);
    };
    scene.addEventListener("load", ready, { once: true });
    pane._dispose = () => {
      sceneQueue.delete(job);
      release();
      if (!sceneQueue.size && sceneFrame) {
        cancelAnimationFrame(sceneFrame);
        sceneFrame = 0;
      }
      window.clearTimeout(readyTimer);
      scene.removeEventListener("load", ready);
      if (!scene.parentElement) return;
      try {
        const doc = scene.contentDocument;
        if (doc) {
          for (const canvas of doc.querySelectorAll("canvas")) {
            const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
            gl?.getExtension("WEBGL_lose_context")?.loseContext();
          }
        }
      } catch (error) {
        /* file:// 下跨域隔离无法读取 contentDocument，靠下面清空 src 触发销毁。 */
      }
      scene.src = "about:blank";
    };
    sceneQueue.add(job);
    startNextScene();

    return pane;
  }

  // 移除旧展台前主动释放 iframe 的 WebGL 上下文并卸载文档，避免连续切换多模型作品时占满上限。
  function disposePane(pane) {
    if (!pane) return;
    if (typeof pane._dispose === "function") {
      pane._dispose();
      pane._dispose = null;
    }
    pane.remove();
  }

  function renderPanes(displays) {
    const keep = new Set(displays.map((display) => display.sceneKey || display.href));
    // 先释放不再需要的旧展台，再挂载新场景，避免切换瞬间双倍占用 WebGL 上下文。
    for (const pane of [...panesEl.children]) {
      if (!keep.has(pane.dataset.key)) disposePane(pane);
    }
    for (const [index, display] of displays.entries()) {
      const key = display.sceneKey || display.href;
      let pane = [...panesEl.children].find((node) => node.dataset.key === key);
      if (!pane) {
        pane = createPane(display);
        panesEl.append(pane);
      }
      pane.style.order = String(index);   // 只改视觉顺序，不移动节点，避免 iframe 重新加载
    }
    panesEl.dataset.count = String(displays.length);
  }

  function showPromptOnly(work) {
    for (const pane of [...panesEl.children]) disposePane(pane);
    panesEl.dataset.count = "0";
    viewer.classList.add("is-ready");
    viewer.classList.add("is-prompt-only");
    pendingStage.hidden = false;
    viewerHint.hidden = true;
  }

  function hidePromptOnly() {
    pendingStage.hidden = true;
    viewer.classList.remove("is-prompt-only");
  }

  function setFactNote(el, text) {
    if (!el) return;
    if (text) {
      el.hidden = false;
      el.textContent = text;
    } else {
      el.hidden = true;
      el.textContent = "";
    }
  }

  function setFactValue(el, text, unset) {
    el.textContent = text;
    el.classList.toggle("is-unset", Boolean(unset));
  }

  function renderSource(work) {
    const label = work.sourceLabel || work.source || "未标明";
    factSource.replaceChildren();
    if (work.sourceUrl) {
      const link = document.createElement("a");
      link.href = work.sourceUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.className = "source-link";
      link.textContent = label;
      factSource.append(link);
      return;
    }
    factSource.textContent = label;
  }

  function isUnsetMetric(value) {
    return !value || value === "未记录" || value === "未实测" || value === "暂无";
  }

  const tokensPerUnit = { "": 1, K: 1_000, M: 1_000_000, B: 1_000_000_000 };
  const millionsFormat = new Intl.NumberFormat("en-US", {
    useGrouping: false,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  function formatTokens(value) {
    const raw = String(value ?? "").trim();
    const match = raw.match(/^(\d[\d,\s]*(?:\.\d+)?)\s*([KMB]?)\s*(?:tokens?\s*)?([（(].*[）)])?$/i);
    if (!match) return raw;
    const [, number, unit, note = ""] = match;
    const tokens = Number(number.replace(/[,\s]/g, "")) * tokensPerUnit[unit.toUpperCase()];
    return `${millionsFormat.format(tokens / tokensPerUnit.M)}M${note}`;
  }

  // 微缩版本沿用表头、列宽、行与勾选行为。每行只对应一次实测。
  function createModelTable(body, checkboxName, onChange) {
    if (body !== modelTableBody) {
      const table = modelTableBody.closest("table");
      body.before(table.querySelector("colgroup").cloneNode(true), table.tHead.cloneNode(true));
    }
    body.addEventListener("click", (event) => {
      const row = event.target.closest("tr[data-variant]");
      if (!row || event.target.closest("input, label")) return;
      row.querySelector('input[type="checkbox"]').click();
    });
    body.addEventListener("change", (event) => {
      const input = event.target;
      if (input.type !== "checkbox" || input.name !== checkboxName) return;
      onChange(input);
      if (!input.isConnected) {
        body.querySelector(`input[value="${CSS.escape(input.value)}"]`)?.focus({ preventScroll: true });
      }
    });
    return (variants, ids) => renderModelRows(body, checkboxName, variants, ids);
  }
  window.createModelTable = createModelTable;

  function renderModelRows(body, checkboxName, variants, variantIds) {
    body.replaceChildren();
    for (const variant of variants) {
      const row = document.createElement("tr");
      row.dataset.variant = variant.id;
      const checked = variantIds.includes(variant.id);
      const { name, effort } = splitModelName(variant.model);

      const cellCheck = document.createElement("td");
      cellCheck.className = "cell-check";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = checkboxName;
      input.value = variant.id;
      input.checked = checked;
      input.id = `${checkboxName}-check-${variant.id}`;
      input.setAttribute("aria-label", `在展台中显示 ${variant.model || "未记录"}`);
      cellCheck.append(input);

      const cellModel = document.createElement("td");
      cellModel.className = "cell-model";
      const label = document.createElement("label");
      label.htmlFor = input.id;
      label.className = "model-name";
      label.textContent = name || variant.model || "未记录";
      const agent = document.createElement("span");
      agent.className = "model-agent";
      agent.textContent = variant.agent || "未记录";
      // 模型就是 Agent 本身时（如 Grok Bot），不重复显示第二行。
      if (String(variant.agent || "").toLowerCase() !== String(variant.model || "").toLowerCase()) {
        cellModel.append(label, agent);
      } else {
        cellModel.append(label);
      }

      const cellEffort = document.createElement("td");
      cellEffort.className = "cell-effort";
      cellEffort.textContent = effort || "—";

      const cellDuration = document.createElement("td");
      cellDuration.className = "cell-num";
      const duration = variant.duration || "未记录";
      cellDuration.textContent = tableValue(duration);
      cellDuration.title = duration;

      const cellTokens = document.createElement("td");
      cellTokens.className = "cell-num";
      const tokens = formatTokens(variant.tokens);
      cellTokens.textContent = tableValue(tokens || "未记录");
      cellTokens.title = tokens || "未记录";

      row.classList.toggle("is-active", checked);
      row.append(cellCheck, cellModel, cellEffort, cellDuration, cellTokens);
      body.append(row);
    }
  }

  // 表格里只保留主数值：去掉空格与括号内的补充说明，完整内容放在 title 里。
  const tableValue = (value) =>
    String(value || "")
      .replace(/\s+/g, "")
      .replace(/[（(].*?[）)]/g, "");

  function renderFacts(work) {
    const pending = isPromptOnly(work);
    renderSource(work);

    // 提示词出处：说明题面是来源原文、译文还是改写稿，没有记录时不显示这一行。
    const provenance = String(work.promptProvenance || "").trim();
    factProvenanceRow.hidden = !provenance;
    factProvenance.textContent = provenance;

    if (pending) {
      setFactValue(factModel, "未实测", true);
    } else {
      setFactValue(factModel, work.model || "未记录", isUnsetMetric(work.model));
    }

    if (factAgentRow && factAgent) {
      if (!pending && work.agent) {
        factAgentRow.hidden = false;
        factAgent.hidden = false;
        setFactValue(factAgent, work.agent, false);
      } else {
        factAgentRow.hidden = true;
        factAgent.textContent = "";
      }
    }

    if (pending) {
      setFactValue(factDuration, "未实测", true);
      setFactValue(factTokens, "未实测", true);
      setFactNote(
        factModelNote,
        work.modelClaimed ? `来源声称：${work.modelClaimed}（未核实）` : ""
      );
      setFactNote(factDurationNote, "");
      setFactNote(factTokensNote, "");
      return;
    }

    setFactValue(factDuration, work.duration || "未记录", isUnsetMetric(work.duration));
    const tokens = formatTokens(work.tokens);
    setFactValue(factTokens, tokens || "未记录", isUnsetMetric(tokens));
    setFactNote(factModelNote, "");
    setFactNote(factDurationNote, "");
    setFactNote(factTokensNote, "");
  }

  function select(id, options) {
    const settings = options || {};
    const work = WORKS.find((item) => item.id === id) || WORKS[0];
    if (!work) return;
    const workChanged = currentId !== work.id;

    const pending = isPromptOnly(work);
    const variants = orderedVariants(work);
    const allIds = variants.map((variant) => variant.id);

    // 作品切换时回到默认勾选（多版本全部勾上）；同一作品内保留已经勾选的版本，顺序按版本表排列。
    // 左栏模型筛选只管列表，不影响勾选。
    let wanted;
    if (Array.isArray(settings.variantIds)) {
      wanted = settings.variantIds.length ? settings.variantIds : defaultVariantIds(work);
    } else if (settings.variantId) {
      wanted = [settings.variantId];
    } else {
      wanted = work.id === currentId ? selectedVariantIds : defaultVariantIds(work);
    }
    // 版本表里允许出现同 id 的多行，展台只按 id 去重，避免同一个版本并排出现多次。
    let ids = allIds.length <= 1
      ? allIds.slice()
      : [...new Set(allIds.filter((variantId) => wanted.includes(variantId)))];
    if (!ids.length) ids = allIds.slice(0, 1);
    if (pending) ids = allIds.slice(0, 1);

    const displays = ids.map((variantId) => displayWork(work, variantId));
    if (!displays.length) displays.push(displayWork(work, ""));   // 仅有提示词、没有实测版本的作品
    const primary = displays[0];
    currentId = work.id;
    selectedVariantIds = ids;

    for (const card of list.querySelectorAll(".card")) {
      const selected = card.dataset.id === work.id;
      if (selected || card.getAttribute("aria-pressed") === "true") {
        const thumbHost = card.querySelector(".card-thumb");
        const image = thumbHost?.querySelector("img");
        const src = selected ? primary.thumb : image?.dataset.defaultSrc;
        if (thumbHost && image && src) {
          if (window.PromptThumbLoader) {
            window.PromptThumbLoader.update(thumbHost, src);
          } else if (image.getAttribute("src") !== src) {
            image.src = src;
          }
        }
      }
      card.setAttribute("aria-pressed", String(selected));
    }

    titleEl.textContent = work.title;
    const comparable = !pending && variants.length > 1;
    modelCompare.hidden = !comparable;
    factsSingle.hidden = comparable;
    if (comparable) renderModelTable(orderedVariants(work), ids);
    else modelTableBody.replaceChildren();
    renderFacts(primary);

    promptText.textContent = primary.prompt;
    promptText.scrollTop = 0;

    if (pending) {
      showPromptOnly(primary);
    } else {
      hidePromptOnly();
      renderPanes(displays);
      if (workChanged) panesEl.scrollTop = 0;
      viewerHint.hidden = displays.some((display) => display.showViewerHint === false);
    }

    if (settings.updateHash) saveMiniatureRoute(routeHash(work, ids));
  }

  function saveMiniatureRoute(hash) {
    if (location.hash === hash) return;
    try {
      history.replaceState({ ...history.state, miniature: hash }, "", hash);
    } catch {
      // 部分浏览器限制 file:// 页面改写历史记录，仍可单独更新锚点。
      location.replace(hash);
    }
  }

  list.addEventListener("click", (event) => {
    const card = event.target.closest(".card");
    if (!card) return;
    select(card.dataset.id, { updateHash: true });
  });

  // 复用同一组控件，切换分栏时分别恢复搜索词和模型。
  document.addEventListener("sectionchange", ({ detail }) => {
    const switching = detail.section !== section;
    if (!switching && !detail.force) return;
    closeMenus();
    if (switching) {
      filters[section].query = search.value;
      if (section === "miniature") renderPanes([]);
    }
    section = detail.section;
    const saved = filters[section];
    search.value = saved.query;
    search.placeholder = section === "video" ? "搜索视频" : saved.placeholder;
    search.setAttribute("aria-label", saved.placeholder);
    searchClear.hidden = !search.value;
    renderList();
    if (section === "miniature") {
      const route = parseRoute(externalSection() ? history.state?.miniature : location.hash);
      const targetId = currentId || (WORKS.some((work) => work.id === route.id) ? route.id : WORKS[0].id);
      const targetVariants = currentId ? selectedVariantIds : route.variantIds;
      select(targetId, { variantIds: targetVariants });
      if (externalSection() || targetId !== route.id) {
        saveMiniatureRoute(routeHash(currentWork(), selectedVariantIds));
      }
    }
  });

  search.addEventListener("input", () => {
    searchClear.hidden = search.value.length === 0;
    renderList();
  });

  searchClear.addEventListener("click", () => {
    search.value = "";
    searchClear.hidden = true;
    renderList();
    search.focus();
  });

  // 筛选和提示词版本共用开合、键盘导航与焦点管理，选中后的业务逻辑各自处理。
  const dropdowns = [
    ...filterControls,
    { key: "language", button: $("#image-lang"), menu: $("#image-lang-menu") },
    { key: "version", button: $("#video-prompt-version"), menu: $("#video-prompt-menu") }
  ];

  function closeMenus() {
    for (const { button, menu } of dropdowns) {
      menu.hidden = true;
      button.setAttribute("aria-expanded", "false");
    }
  }

  for (const { key, button } of filterControls) {
    button.addEventListener("change", () => {
      filters[section][key] = button.value;
      renderList(true);
      if (section === "miniature" && button.value && !workModelNames(currentWork()).includes(button.value)) {
        const first = list.querySelector(".card");
        if (first) select(first.dataset.id, { updateHash: true });
      }
    });
  }

  for (const { key, button, menu } of dropdowns) {
    button.addEventListener("click", () => {
      const open = menu.hidden;
      closeMenus();
      if (!open) return;
      menu.hidden = false;
      button.setAttribute("aria-expanded", "true");
      const target = menu.querySelector('[aria-selected="true"]') || menu.firstElementChild;
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "nearest" });
    });

    menu.addEventListener("click", (event) => {
      const option = event.target.closest(".model-option");
      if (!option) return;
      closeMenus();
      button.value = option.dataset[key] || "";
      button.dispatchEvent(new Event("change"));
      button.focus({ preventScroll: true });
    });

    menu.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeMenus();
        button.focus();
        return;
      }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      const options = [...menu.querySelectorAll(".model-option")];
      event.preventDefault();
      const index = options.indexOf(document.activeElement);
      let next = 0;
      if (event.key === "ArrowDown") next = (index + 1) % options.length;
      else if (event.key === "ArrowUp") next = (index - 1 + options.length) % options.length;
      else if (event.key === "End") next = options.length - 1;
      options[next].focus();
    });

    menu.addEventListener("focusout", () => {
      window.setTimeout(() => {
        if (!menu.hidden && !menu.contains(document.activeElement) && !button.contains(document.activeElement)) {
          closeMenus();
        }
      }, 0);
    });
  }

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".model-menu, .model-filter")) closeMenus();
  });

  $("#clear-search").addEventListener("click", () => {
    search.value = "";
    searchClear.hidden = true;
    // 只清筛选条件，展台与勾选保持原样。
    filters[section].model = "";
    if (section !== "miniature") filters[section].category = "";
    renderList();
    search.focus();
  });

  document.addEventListener("keydown", (event) => {
    const typing = event.target instanceof HTMLElement &&
      (event.target.tagName === "INPUT" || event.target.tagName === "TEXTAREA" || event.target.isContentEditable);

    if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      search.focus();
      return;
    }

    if (event.key === "Escape" && document.activeElement === search) {
      search.value = "";
      searchClear.hidden = true;
      renderList();
      search.blur();
    }
  });

  function fallbackCopy(text, trigger) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();

    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (error) {
      copied = false;
    }

    area.remove();
    trigger.focus({ preventScroll: true });
    return copied;
  }

  function showCopyResult(copied) {
    if (!copied) {
      copyButton.title = "请手动复制";
      copyButton.setAttribute("aria-label", "复制失败，请手动选择提示词");
      const range = document.createRange();
      range.selectNodeContents(promptText);
      const selection = window.getSelection();
      if (selection) {
        selection.removeAllRanges();
        selection.addRange(range);
      }
      promptText.focus({ preventScroll: true });
      window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        copyButton.title = "复制提示词";
        copyButton.setAttribute("aria-label", "复制提示词");
      }, 2200);
      return;
    }

    copyButton.classList.add("is-done");
    copyButton.title = "已复制";
    copyButton.setAttribute("aria-label", "已复制");
    window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      copyButton.classList.remove("is-done");
      copyButton.title = "复制提示词";
      copyButton.setAttribute("aria-label", "复制提示词");
    }, 1700);
  }

  async function copyText(text, trigger) {
    let copied = false;

    if (navigator.clipboard && window.isSecureContext) {
      copied = await Promise.race([
        navigator.clipboard.writeText(text).then(
          () => true,
          () => false
        ),
        new Promise((resolve) => window.setTimeout(() => resolve(false), 600))
      ]);
    }

    return copied || fallbackCopy(text, trigger);
  }

  // 视频按版本分列，保留各版本的来源和说明。
  window.createVersionTable = function (body, name, onChange) {
    function sync(ids) {
      for (const cell of body.querySelectorAll("[data-variant]")) {
        cell.classList.toggle("is-active", ids.includes(cell.dataset.variant));
      }
    }

    body.addEventListener("change", (event) => {
      const input = event.target.closest('input[type="checkbox"]');
      if (!input) return;
      const ids = Array.from(body.querySelectorAll("input:checked"), (el) => el.value);
      if (!ids.length) {
        input.checked = true;
        showToast("至少保留一个版本用于预览");
        return;
      }
      sync(ids);
      onChange(ids);
    });

    body.addEventListener("click", (event) => {
      const cell = event.target.closest("[data-variant]");
      if (!cell || event.target.closest("input,label,a")) return;
      body.rows[0].cells[cell.cellIndex].querySelector("input").click();
    });

    return function render(columns, ids, heading = "模型") {
      body.replaceChildren();
      function addRow(label, value, header = false) {
        const row = body.insertRow();
        const th = document.createElement("th");
        th.scope = "row";
        th.textContent = label;
        row.append(th);
        for (const item of columns) {
          const cell = document.createElement(header ? "th" : "td");
          if (header) cell.scope = "col";
          cell.dataset.variant = item.id;
          cell.classList.toggle("is-active", ids.includes(item.id));
          cell.append(value(item) || "未记录");
          row.append(cell);
        }
        return row;
      }
      addRow(heading, (item) => {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.name = name;
        input.value = item.id;
        input.checked = ids.includes(item.id);
        input.setAttribute("aria-label", ["在展台中显示", item.edition, item.name || item.model].filter(Boolean).join(" "));
        label.title = item.label || item.model || item.name;
        label.append(input, item.edition || item.name);
        if (item.edition) {
          const sub = document.createElement("span");
          sub.textContent = item.name;
          label.append(sub);
        }
        return label;
      }, true);
      return addRow;
    };
  };

  window.copyCollectionText = copyText;

  async function copyPrompt() {
    showCopyResult(await copyText(current().prompt, copyButton));
  }

  copyButton.addEventListener("click", copyPrompt);

  // 模型对照表：勾选即加入展台，取消即移出；至少保留一个版本。
  const renderModelTable = createModelTable(modelTableBody, MODEL_CHECKBOX_NAME, (input) => {
    const work = currentWork();
    if (!work) return;
    const checked = selectedVariantIds.filter((id) => id !== input.value);
    if (input.checked) checked.push(input.value);
    if (!checked.length) {
      input.checked = true;
      showToast("至少保留一个模型用于预览");
      return;
    }
    select(work.id, { variantIds: checked, updateHash: true });
  });

  panesEl.addEventListener("click", (event) => {
    const button = event.target.closest('[data-action="download"]');
    if (button) downloadScene(button);
  });

  window.addEventListener("hashchange", () => {
    if (externalSection()) return;
    const route = parseRoute(window.location.hash);
    const id = route.id || WORKS[0].id;
    if (WORKS.some((work) => work.id === id)) {
      select(id, { variantIds: route.variantIds });
    }
  });

  window.__hydrateMiniatureWorks = () => {
    if (!pendingMerged && Array.isArray(window.CITY_COLLECTION_PENDING)) {
      rebuildWorks();
      list.dataset.total = String(WORKS.length);
    }
  };

  function externalSection() {
    return !location.hash || /^#(video|image)(?:\/|$)/.test(location.hash);
  }
  const startsElsewhere = externalSection();
  const initialRoute = parseRoute(startsElsewhere ? history.state?.miniature : location.hash);
  const initialWorkId = WORKS.some((work) => work.id === initialRoute.id)
    ? initialRoute.id
    : WORKS[0].id;
  // 直达其他分区或待测微缩数据尚未按需加载时，先不创建微缩缩略图、播放器或 WebGL 上下文。
  if (!startsElsewhere && pendingMerged) renderList();
  if (!startsElsewhere && pendingMerged) select(initialWorkId, { variantIds: initialRoute.variantIds });

  // 旧链接（例如已撤下的 #changqing-apartment-gemini）回落到现有作品时，
  // 把地址栏同步到当前作品的规范 hash，避免留下指向不存在版本的路由。
  if (!startsElsewhere && pendingMerged && initialWorkId !== initialRoute.id) {
    saveMiniatureRoute(routeHash(currentWork(), initialRoute.variantIds));
  }
})();
