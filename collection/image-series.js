/* 历史作品与实测记录独立。只在展示时按 Skill 或相同原词分组。 */
(function () {
  "use strict";
  const runs = window.CITY_COLLECTION_IMAGES.filter(item => !item.archiveOnly);
  const groups = new Map();
  const skills = new Map();
  const promptKey = item => item.prompt?.trim().replace(/\r\n?/g, "\n") || item.id;

  // 样例依次记录编号、标题、尺寸、作品校验值，以及可选的对照尺寸和校验值。
  function skill(repo, author, title, category, samples = [], method = "") {
    const id = repo.split("/")[1];
    const sourceUrl = "https://github.com/" + repo;
    const sourceLabel = author + " · " + id;
    const group = { id, title, category, sourceLabel, sourceUrl, members: [], workflow: true };
    for (const [key, name, width, height, sha256, referenceSize, sourceSha256] of samples) {
      const base = "images/series/" + id + "/" + key;
      const item = {
        id: key, title: name, category, sourceLabel, sourceUrl, sample: true,
        model: method ? "" : "gpt-image", method, width, height, sha256,
        thumb: base + "-thumb.webp", preview: base + ".webp"
      };
      if (referenceSize) Object.assign(item, {
        reference: base + "-reference.webp", referenceRole: "input", referenceSize, sourceSha256
      });
      group.members.push(item);
    }
    groups.set(id, group);
    skills.set(sourceUrl, group);
  }

  skill("WiseWong6/blue-poster", "Wise Wong", "蓝晒海报", "蓝晒建筑", [
      ["blue-01", "东京塔夜色", 1086, 1448, "c5b0ffc4ae8e85a00c8f42f27336226db9536dcf499309a8dd4e1995f5d97088", "960 × 1440", "6c2d093cf8c5dea050b6d632a8a29857f0983237b04ce8364e005fd614e928f6"],
      ["blue-02", "腾冲 · 湖中人", 1080, 1440, "3ac950a3dbb04212a6eabe3f2d7cfede3eacf0f68cbba8c7e934b93a5915b40c", "1440 × 811", "c37b99eeb1b2348deaf48fb99d8f2ff7df006bfdaf08c686f0694652c5d346ed"],
      ["blue-03", "宁波 · 孤独的教堂", 1080, 1440, "cb243db4bba4931c4c32986514cb86da302275fd647ec45e41e15bdc8f6d766f", "1080 × 1440", "0b299b08e21c592a739374de15e8af99aa39f746ba0dacf3b06813040f0b7bf0"],
      ["blue-04", "东京塔街景", 1080, 1440, "dcc64f8984c46f98ee4675499f82afd5428f19dbd9b0e8fc9d2731008dd15592", "1080 × 1440", "0b99797a83a24e578f0d92e267b3f0a0fd21a97d2f2cafc5dca87054a10b3604"],
      ["blue-05", "雪地孤树", 1080, 1441, "ccc3a68ad83a3876011de6fe23e8e79d631d43f9359f7b5a4b48937201c9e2e2", "960 × 1440", "6e1b34c06b5c6abaa04e90d66786bd471a6cdaf55abfe98a6b024b41d3dc7a47"],
      ["blue-06", "摩天轮", 1080, 1441, "6d852bf3e3ca8acd8143f8352a107a8736a4e790995ffe72b4cb886d9c00d480", "1440 × 960", "d2fb4edc26235091ee96a77921f12446ba2199aae3621d939dd392de79d0e0b2"],
      ["blue-07", "杭州机场", 1080, 1440, "36d0c3c7a0ac3b1f2d6b5376995525ff56e4ca5e8eeb8fe7516cfdbd6b56632e", "1440 × 810", "ca629d69de5d9e5bf45a4f812bdd3ef2e72d345cf52881d2bef0ee15002a532a"],
      ["blue-08", "暮色行舟", 1080, 1440, "07f3f384405213b7d7ece882c62d8ca48d9a329c522879c8ab7a7131b0ad75a3", "1440 × 960", "dd64ccc2347ecd794c489fdab44b87cbdbd927a371b3b2ff1dad57a7a2ca8512"],
      ["blue-09", "城市立面", 1080, 1440, "21e2669faf0e33e52f76b16693e107fab13e1dcf9971a79895ef3ea20517e1d7", "1440 × 960", "0013891907029d7f5065f3278fb312b17dfd94d0ac2214e1dac8b2a6f46824e7"],
      ["blue-10", "蓝晒九景", 1080, 1440, "d5bc66cd0c66398e6630f3e043cb897c968c946bb01c2337e548552701498d31", "1080 × 1440", "6ea7e165f330822546e6e498a7f37cb5b820d6b5a08554708db83179e0e4e320"]
  ]);
  skill("carolinaaafy/travel-memory-sticker-card", "carolinaaafy", "旅行记忆", "旅行纪念品", [
      ["travel-01", "东京塔与花房", 1080, 1440, "a73ace2ca376945befbd1ca64ec70452d7e2e029c806c260fbb48b9fad4621c2"],
      ["travel-02", "花瓶与海上日落", 1080, 1440, "7f5f92f8a96967cfb5c5a6c908461689c8beabc999de2b7b906f3d86f071f826"],
      ["travel-03", "海浪与山湖", 1080, 1440, "afe8e14fe5a3312431c91659ff9e341c1dfcb757f8641f044dd1de86fa1c79e4"],
      ["travel-04", "云端与风车海岸", 1080, 1440, "bd392e55edc9eea1aaf7f389cffa644fe944c147a493a58c5199e9bd08a34a85"],
      ["travel-05", "草甸与林荫路", 1080, 1440, "a9b73b37fb4e88a2f85b4635c59371cd0745728c00c0c227342ba6715db6639b"]
  ]);
  skill("WiseWong6/memory-fragment-posters", "Wise Wong", "拼图与票根", "记忆碎片", [
      ["puzzle-06", "海上日落 · 拼图", 1200, 1600, "56011c527f162967cea287c69e49158a20df718c925ed80c2ae3ea81b58f2daa"],
      ["puzzle-05", "杭州机场 · 拼图", 1200, 1600, "fdf5986b99cafef3793802b581a619196f0d1abcc02a99687cbeb970e77c4662"],
      ["puzzle-04", "南京陵园路 · 拼图", 1200, 1600, "c4b05f1349afa2f0f064d5bb6f4e3bf3d008a99b1981ab15c0b23debdc987b5f"],
      ["ticket-07", "雪中树影 · 票根", 1200, 1600, "a78b0fad5f363a7e58d90e6b80f8f63e11137599ca63eedb9acb95b0c1e3d972"],
      ["ticket-09", "雪夜街角 · 票根", 1200, 1600, "2a0e6b375da91a2281ad1e7d97ef8ef2456b69c39dc8d9bd2349e1b99409a7aa"],
      ["ticket-08", "招牌人物 · 票根", 1200, 1600, "1038d5524c1791180ce5a6cc7108ea62e69aaa2987c3af2292ab9b0f069f1d64"],
      ["puzzle-10", "完整拼接 · 拼图", 1200, 1600, "2fe0f3f00605e7049dc90c1d21ffb8faa5632193034ac10d2be4d88d21352e56"],
      ["ticket-10", "完整拼接 · 票根", 1200, 1600, "bbeac05a62fe6252d0c33cfc06a73ffccf332d4b648a4336140db83244f02ed8"],
      ["puzzle-01", "雪山与海 · 拼图", 1200, 1600, "44c16d8d1d7390e44d16552576d683da678c1f7265335eadb399aa364533e8fa"],
      ["puzzle-02", "黄金岁月 · 拼图", 1200, 1600, "076f8c6f50165c6a878bca6300a6c1daba8a4df3a93c9eace0f98e2c473329c8"],
      ["puzzle-03", "夕阳的机翼 · 拼图", 1200, 1600, "5553bb28e967c8447666b3907adfc8a93d51b5762a7131174aa37e79686b83e6"],
      ["puzzle-07", "雪中树影 · 拼图", 1200, 1600, "08e4d66fc2013413211f303a501652e9940366e21eabd240c2a9e54d239a24b8"],
      ["puzzle-08", "招牌人物 · 拼图", 1200, 1600, "b4dcb8a476d334d1db32c9a404fddd7664f79e49b5940017157bf6f6678fe5dc"],
      ["puzzle-09", "雪夜街角 · 拼图", 1200, 1600, "fd73362c87f24f6c1b388dd0315a5e82b8388b7317b077b099e7f50cbc67bffb"],
      ["ticket-01", "雪山与海 · 票根", 1200, 1600, "982f8230a7b92c5853fe2bdf152758512e9d46e596d4e2e52016b2be96acb204"],
      ["ticket-02", "黄金岁月 · 票根", 1200, 1600, "b2f9ac305b17cf9998bf1392c41e7bc6a837f87d4c955eae5c82e68836b29833"],
      ["ticket-03", "夕阳的机翼 · 票根", 1200, 1600, "4d0f2bf9c518e9db7d748a68d040db4aba45a7bb1b7f544b606bc6a0e8f5f146"],
      ["ticket-04", "南京陵园路 · 票根", 1200, 1600, "5a58a4101a76f4c2c2c4008829c67405ef0dead152a278b7b62c16bceea6b1eb"],
      ["ticket-05", "杭州机场 · 票根", 1200, 1600, "03828b83ab2d09373199cfabdc3894456dd89f763a2f938125aa18afbdc957c1"],
      ["ticket-06", "海上日落 · 票根", 1200, 1600, "00f868ce656558f3ac710666b82cdf88ff903ce0aca932d9b28a71af6d08aefe"]
  ], "原照裁切");

  const split = runs.find(item => item.id === "poster-63");
  if (split) groups.set(promptKey(split), {
    id: "photo-geometry", title: split.category, category: split.category, members: [],
    sourceLabel: "一闪一闪亮晶晶 · 小红书", sourceUrl: split.sourceUrl
  });
  skill("LiamGvchi/gc-minimal-zine-poster", "LiamGvchi", "极简小志", "极简小志", [
      ["zine-01", "风扇摇头", 971, 1619, "2107075050e44609998e01300cdd60e07f11eabe5dec7cb483eae264d0140b7d"],
      ["zine-02", "雨水的回声", 971, 1619, "8590d77960cb3d9faa97611041877aaa640bd320a91bf1d47a0a5489a27cda12"],
      ["zine-03", "清扫街道的小鸟", 971, 1619, "a2105a0ad0e2c6dcea3c0113a88152f6785cee83bf25e3281d3174ccb3faee76"],
      ["zine-04", "蚊声与呼噜声", 971, 1619, "3a61716e6e3a0aed04c157d6d4175331ec31782139828372d187687c5767130e"],
      ["zine-05", "被子炒人", 971, 1619, "d526ffdf4ab07a3dd24d0a27648743b28e6d6d24e7d0eed8c277eb9be4c48ed0"],
      ["zine-06", "白天与夜晚", 971, 1619, "5343d5c315d0ddb90002b86fc2e69b8d00d0aeb15caff98444a40a08a3a12c43"],
      ["zine-07", "月亮怕黑", 971, 1619, "2462cfd797068c3e28ea86f2a6418905666b15629cda4304081d5caad97aec48"]
  ]);
  skill("studio-sophie/collage-poster-skill", "Studio Sophie", "双色拼贴", "双色拼贴");
  skill("jiahuiqu17/paper-signal", "jiahuiqu17", "纸本印刷", "纸本印刷");
  skill("wujerry53-cpu/photo-to-poster-skills", "Jerry", "东京塔手绘旅行记", "摄影与手绘");

  for (const item of runs) {
    const repo = item.sourceUrl.split("/").slice(0, 5).join("/");
    const workflow = item.sourceKind === "skill";
    const key = workflow ? "skill:" + item.sourceUrl : promptKey(item);
    let group = skills.get(repo) || groups.get(key);
    if (!group) {
      group = { id: item.id, title: item.title, category: item.category, members: [], workflow };
      groups.set(key, group);
    }
    group.members.push(item);
  }

  // 系列卡片按首张编号命名，详情仍用各张作品名。
  const seriesTitles = new Map([
    ["poster-85", "透明结构图解"],
    ["poster-87", "水彩明信片"]
  ]);
  const featured = new Set(["poster-78", "poster-79", "poster-80", "poster-81", "poster-82", "poster-83", "poster-84",
    ...seriesTitles.keys(), "poster-90", "poster-91", "poster-92"]);
  const visible = [...groups.values()].filter(group => group.members.length);
  const gallery = visible.filter(group => !featured.has(group.id));
  const insert = gallery.findIndex(group => group.id === "paper-signal") + 1;
  gallery.splice(insert, 0, ...visible.filter(group => featured.has(group.id)));
  window.CITY_IMAGE_GROUPS = gallery;
  const formatModel = name => name === "gpt-image" ? "GPT Image" : (name || "");
  for (const group of window.CITY_IMAGE_GROUPS) {
    group.title = seriesTitles.get(group.id) || group.title;
    group.thumb = group.members[0].thumb;
    group.model = group.members[0].model;
    const models = new Set();
    for (const item of group.members) {
      if (Array.isArray(item.variants) && item.variants.length) {
        for (const variant of item.variants) {
          const name = formatModel(variant.model);
          if (name) models.add(name);
        }
      } else {
        const name = formatModel(item.model);
        if (name) models.add(name);
      }
    }
    group.variants = [...models].map(model => ({ model }));
    const fields = [
      group.title, group.category, group.id, group.sourceLabel,
      group.id.replaceAll("-", ""), ...models, group.model?.replaceAll("-", " ")
    ];
    const words = group.members.map(item => [
      ...fields, item.id, item.title, item.category, item.prompt, item.translation,
      item.sourceLabel, item.agent, item.model, item.method, item.license,
      ...(item.variants || []).flatMap(v => [v.model, v.agent, v.method, formatModel(v.model)])
    ].join(" ").toLowerCase());
    group.match = query => group.members[words.findIndex(text => text.includes(query))];
  }
})();
