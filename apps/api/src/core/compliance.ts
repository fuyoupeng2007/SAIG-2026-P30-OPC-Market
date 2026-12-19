const claims = [
  /(?:全网|全市|全场|全国|全球|武汉|世界|行业|销量|排名|口碑|本市|同类|市场|市集|人气)?(?:最(?:好|佳|高|低|优|强|大|小|快|便宜|划算|美|香|受欢迎|畅销|热销|新鲜|值得|正宗|顶级|高级|舒适|耐用|专业|棒|厉害|地道|纯|高端|实惠|值|划算|安全|健康|火|人气|有人气|耐磨|便携|便捷|省钱|清香|有效|出名|有名|精致|精美|好用|好喝|划得来)(?:级|价|吃|喝|看|的)?|第[1壹](?![0-9排层次天件款])|第一(?!排|层|次|天|件|款|个摊位|号摊位)|唯[一壹]|首屈一指|无可替代|无可比拟|独家|首创|领先|无敌|顶[级尖]|天花板|绝无仅有|天下无双|无与伦比|遥遥领先|国家级|世界级|极致|极品|顶配|完美|神级|万能|史无前例|独一无二|顶奢|全网第一|全网销量冠军|行业标杆|遥遥领先|全能王|神奇效果|神效|百分百|药到病除|保证不褪色|永不褪色|NO\.?1(?!\d))/giu,
  /(?:保证|承诺|有效|快速|强效|持久|明显|立刻|瞬间|改善|缓解|帮助|促进|深度|有助于|可以|能够|能|可)*(?:助眠|安眠|舒缓压力|缓解压力|消除疲劳|祛湿|降压|护肝|治好|祛病|抗氧化|抗炎|除菌|治愈系|药用|无毒无害|安神|睡眠|入睡|失眠|治[疗愈]|疗效|药效|根治|治病|消炎|杀菌|抗菌|抑菌|防癌|抗癌|减肥|瘦身|减脂|排毒|养颜|美白|祛痘|祛斑|抗衰|降(?:血压|血糖|血脂|三高)|提[高升]免疫力|增强免疫力|止痛|镇痛|焦虑|抑郁|不过敏|防过敏|抗敏|调理身体|清热解毒|润肺|养胃|见效|包好|特效|功效|疗愈|包治百病|百病)/gu,
  /(?:百分之百|100%|绝对|零风险|无风险|零副作用|无副作用|永久|永不|终身|必买|必入|必备|包有效|保证有效|保证效果|纯天然无害|无害|零添加|假评价|虚假评价|刷(?:单|好评)|五星好评|好评如潮|好评返现|销量冠军|爆款|秒杀|全网疯抢|闭眼入|买到赚到)/gu,
  /(?:1[3-9]\d{9}|[0-9]{17}[\dX]|[\w.+-]+@[\w.-]+\.\w+|(?:微信号?|手机号?|电话|VX|QQ)[:号是]*[\w-]{4,})/giu,
];
const rules = { "30": claims, "31": [], "34": [], "33": [] };
export function audit(raw: string, order: keyof typeof rules = "30") {
  const input = raw.normalize("NFKC");
  const positions: number[] = [];
  let flat = "";
  for (let i = 0; i < input.length; i++)
    if (!/[\s·*_~\u200b-\u200f\-]/u.test(input[i])) {
      flat += input[i];
      positions.push(i);
    }
  const hits: { start: number; end: number; word: string }[] = [];
  for (const pattern of rules[order])
    for (const m of flat.matchAll(pattern)) {
      const start = positions[m.index],
        end = positions[m.index + m[0].length - 1] + 1;
      hits.push({ start, end, word: input.slice(start, end) });
    }
  const spans: typeof hits = [];
  for (const h of hits.sort((a, b) => a.start - b.start)) {
    const last = spans.at(-1);
    if (last && last.end >= h.start) {
      last.end = Math.max(last.end, h.end);
      last.word = input.slice(last.start, last.end);
    } else spans.push(h);
  }
  let rewrite = input;
  for (const h of spans.slice().reverse())
    rewrite = rewrite.slice(0, h.start) + rewrite.slice(h.end);
  rewrite = rewrite
    .replace(/(?:保证|承诺|效果|好评率|有效|的)+(?=[,。;!、\n]|$)/g, "")
    .replace(/[,!、]+(?=[,。;!\n]|$)/g, "")
    .replace(/\([,、]+/g, "(")
    .replace(/\(\s*\)/g, "")
    .replace(/,+/g, "，")
    .replace(/;/g, "；");
  return { input, hits: spans, rewrite };
}
