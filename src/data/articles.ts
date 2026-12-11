export type ArticleCategory = 'basics' | 'care' | 'food' | 'exercise' | 'pain' | 'doctor'

export interface ArticleSection {
  heading?: string
  body?: string
  bullets?: string[]
}

export interface Article {
  id: string
  title: string
  summary: string
  category: ArticleCategory
  emoji: string
  minutes: number
  featured?: boolean
  sections: ArticleSection[]
  sources: string[]
  updatedAt: string
}

export const ARTICLE_CATEGORIES: { id: ArticleCategory | 'all'; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'basics', label: '认识周期' },
  { id: 'care', label: '经期护理' },
  { id: 'food', label: '饮食' },
  { id: 'exercise', label: '运动' },
  { id: 'pain', label: '痛经' },
  { id: 'doctor', label: '就医信号' },
]

export const ARTICLES: Article[] = [
  {
    id: 'when-to-see-doctor',
    title: '这些情况，别再硬扛了',
    summary: '经期不适很常见，但有些信号需要尽快就医。把它们记下来，比忍着更有用。',
    category: 'doctor',
    emoji: '🩺',
    minutes: 4,
    featured: true,
    sections: [
      {
        heading: '需要尽快就医的信号',
        bullets: [
          '1–2 小时就需要换一片卫生巾或卫生棉条，或者持续排出较大的血块',
          '经期超过 7 天仍未干净，或出血量突然比平时明显增多',
          '疼痛剧烈到影响上学、上班、走路，止痛药也缓解不了',
          '伴随晕厥、明显头晕、心慌、发热或持续呕吐',
          '两次经期之间出血、同房后出血，或绝经后再次出血',
          '月经停止超过 3 个月（排除怀孕），或周期长期短于 21 天、长于 35 天',
          '怀疑怀孕的同时出现腹痛或阴道出血',
        ],
      },
      {
        heading: '去看医生前，可以准备什么',
        body: '把最近 3–6 个月的经期开始日期、持续天数、经量变化、疼痛程度和用药记录下来。月月的健康报告可以打印出来，会比「最近很不舒服」有用得多。',
      },
      {
        heading: '不用因为「怕麻烦」而拖延',
        body: '经期问题很多时候可以被改善。医生可能会问病史、做妇科超声或抽血检查，这些都是常见的评估方式。你对自己的身体有知情权，也可以要求医生解释每一项检查的原因。',
      },
    ],
    sources: ['NHS：Periods and fertility – when to get help', 'ACOG：Abnormal Uterine Bleeding', 'Mayo Clinic：Menorrhagia'],
    updatedAt: '2026-11-20',
  },
  {
    id: 'pain-relief',
    title: '痛经的时候，身体在经历什么',
    summary: '热敷、止痛药、休息和轻运动，哪些真的有用？以及什么时候不该再忍。',
    category: 'pain',
    emoji: '🌡️',
    minutes: 5,
    sections: [
      {
        heading: '为什么会痛',
        body: '经期子宫内膜会释放前列腺素，让子宫收缩以排出内膜，收缩过强时就会带来痉挛性疼痛，也可能伴随恶心、腹泻或腰酸。多数原发性痛经在经期前一两天最明显。',
      },
      {
        heading: '可以试试的缓解方式',
        bullets: [
          '下腹部热敷 15–20 分钟，温度以舒适为准，避免烫伤',
          '按说明书使用布洛芬等非甾体抗炎药，饭后服用；有胃病、哮喘、肾病或正在服用其他药物时先咨询医生',
          '保证睡眠，把剧烈运动换成散步、拉伸或瑜伽',
          '少喝冰饮、少盐，减少腹胀和水肿',
          '记录疼痛等级和用药，方便之后和医生沟通',
        ],
      },
      {
        heading: '这些情况要就医',
        body: '如果疼痛逐年加重、止痛药越来越无效、同房时也痛，或疼痛总在经期前后持续很久，需要排查子宫内膜异位症、子宫腺肌症等继发性原因。剧痛伴发热、晕厥或异常出血时请及时就医。',
      },
    ],
    sources: ['ACOG：Dysmenorrhea', 'NHS：Period pain', 'Mayo Clinic：Menstrual cramps'],
    updatedAt: '2026-11-18',
  },
  {
    id: 'cycle-basics',
    title: '认识周期的四个阶段',
    summary: '月经期、卵泡期、排卵期、黄体期，身体在每个阶段想告诉你什么。',
    category: 'basics',
    emoji: '🌙',
    minutes: 4,
    sections: [
      {
        heading: '一个月经周期是什么',
        body: '从这次经期的第一天，到下次经期的前一天，算一个周期。常见长度是 21–35 天，每个人不同，同一个人不同月份也可能有几天差异。',
      },
      {
        heading: '四个阶段',
        bullets: [
          '月经期：子宫内膜脱落，通常持续 3–7 天。容易疲倦、腹痛，注意补铁和休息。',
          '卵泡期：雌激素回升，精力和情绪通常变好，皮肤状态也往往更稳定。',
          '排卵期：卵子释放，白带可能变得清亮、有拉丝感，部分人一侧小腹会短暂胀痛。',
          '黄体期：孕激素升高，可能出现乳房胀痛、腹胀、情绪起伏和食欲变化，也就是常说的经前不适。',
        ],
      },
      {
        heading: '为什么要记录',
        body: '记录不是为了把身体变成一张考核表，而是让你看到自己的模式：什么时候容易头痛、哪几天情绪更低、经量是否变化。这些信息在你就医时会非常有用。',
      },
    ],
    sources: ['NHS：The menstrual cycle', 'ACOG：Menstruation and the menstrual cycle'],
    updatedAt: '2026-11-12',
  },
  {
    id: 'period-care',
    title: '经期的温柔护理清单',
    summary: '从卫生用品到睡眠，把「照顾自己」拆成几件小事。',
    category: 'care',
    emoji: '🧺',
    minutes: 4,
    sections: [
      {
        heading: '卫生用品',
        bullets: [
          '卫生巾建议每 3–4 小时更换一次，量少时也不要超过 6 小时',
          '卫生棉条同样需要及时更换，最长不超过 8 小时；出现高热、皮疹、头晕要立刻就医并告知使用过棉条',
          '月经杯按说明清洗和消毒，外出时准备干净的收纳袋',
        ],
      },
      {
        heading: '身体照顾',
        bullets: [
          '每天用清水清洗外阴即可，不需要冲洗阴道内部，也不建议使用香味护理液',
          '内裤选择透气材质，经期可以多备几条',
          '保证睡眠，经期前一晚少熬夜，能明显减轻第二天的疲惫和情绪波动',
          '如果容易漏，睡前可以换加长款，或在床上垫一条旧毛巾',
        ],
      },
      {
        heading: '情绪也需要被照顾',
        body: '经期情绪起伏是激素变化带来的正常反应，不是「矫情」。提前把重要的事错开、给自己留一点空白，会比硬撑更有效。',
      },
    ],
    sources: ['NHS：Sanitary products', 'ACOG：Menstrual hygiene'],
    updatedAt: '2026-11-10',
  },
  {
    id: 'food-for-period',
    title: '经期吃什么，会舒服一点',
    summary: '补铁、少盐、温热饮食，以及那些被夸大的「经期神药」。',
    category: 'food',
    emoji: '🍲',
    minutes: 4,
    sections: [
      {
        heading: '优先补铁',
        body: '经期会流失铁。红肉、动物肝脏、贝类、豆类和深绿叶菜都是铁的来源，搭配富含维生素 C 的蔬果（如橙子、彩椒、猕猴桃）能帮助吸收。如果经量大、容易头晕，建议就医检查血常规。',
      },
      {
        heading: '减轻腹胀和情绪波动',
        bullets: [
          '少盐：外卖、腌制品和零食里的钠容易加重水肿',
          '少咖啡因：咖啡、浓茶和能量饮料可能加重焦虑和乳房胀痛',
          '补镁：坚果、香蕉、燕麦、深绿叶菜，对经前不适可能有帮助',
          '规律吃饭，别用甜食代替正餐，血糖起伏会让情绪更不稳',
        ],
      },
      {
        heading: '关于「经期不能吃」',
        body: '冰饮、辛辣食物并不会直接伤害子宫，但如果你发现自己吃了会更不舒服，就按身体反馈调整。没有一种食物能治疗痛经或「排毒」，不必为偶尔的一杯奶茶自责。',
      },
    ],
    sources: ['中国居民膳食指南（2022）', 'NHS：Iron deficiency anaemia', 'ACOG：Premenstrual syndrome'],
    updatedAt: '2026-11-15',
  },
  {
    id: 'exercise-on-period',
    title: '经期可以运动吗？',
    summary: '可以，而且往往有帮助。关键是强度，而不是「必须坚持」。',
    category: 'exercise',
    emoji: '🧘',
    minutes: 3,
    sections: [
      {
        heading: '大多数时候可以',
        body: '轻到中等强度的运动不会伤害身体，反而可能通过内啡肽缓解疼痛和情绪低落。散步、拉伸、瑜伽、游泳、低强度力量训练都可以。',
      },
      {
        heading: '这样安排更舒服',
        bullets: [
          '经期前一两天以舒缓为主，等量少后再恢复强度',
          '运动前热身，运动中如果头晕、恶心或疼痛加重就停下来',
          '游泳时使用卫生棉条或月经杯，并按说明及时更换',
          '把目标和「今天舒服一点」绑定，而不是配速或卡路里',
        ],
      },
      {
        heading: '不必逞强',
        body: '如果经量很大、明显贫血、或痛经剧烈，休息是更合适的选择。等身体允许再恢复，不会让之前的训练白费。',
      },
    ],
    sources: ['ACOG：Exercise during menstruation', 'NHS：Period pain'],
    updatedAt: '2026-11-08',
  },
  {
    id: 'irregular-cycle',
    title: '周期不规律，先别慌',
    summary: '偶尔提前或推迟几天很常见。真正需要留意的是持续的变化。',
    category: 'basics',
    emoji: '🌿',
    minutes: 4,
    sections: [
      {
        heading: '常见的影响因素',
        bullets: [
          '压力、熬夜和时差',
          '体重快速变化、过度节食或高强度运动',
          '甲状腺功能异常、多囊卵巢综合征等内分泌问题',
          '部分药物，如紧急避孕药、某些精神科药物',
          '青春期和围绝经期，周期本身就容易波动',
        ],
      },
      {
        heading: '怎么判断要不要就医',
        body: '如果周期长期短于 21 天或长于 35 天、停经超过 3 个月、出血量明显变化，或伴随痤疮、多毛、体重变化，建议就医评估。医生可能会结合病史、超声和激素检查判断。',
      },
      {
        heading: '记录能帮上什么',
        body: '至少连续记录 3 个周期的开始日期和经期天数，比回忆「好像一直不准」更有说服力。月月的统计页会显示波动范围，健康报告可以带给医生。',
      },
    ],
    sources: ['NHS：Irregular periods', 'ACOG：Abnormal uterine bleeding'],
    updatedAt: '2026-11-05',
  },
  {
    id: 'ovulation-basics',
    title: '备孕时，怎么找到排卵日',
    summary: '日历推算只是起点，身体信号和排卵试纸能提供更多线索。',
    category: 'basics',
    emoji: '🌱',
    minutes: 5,
    sections: [
      {
        heading: '几种常见的判断方式',
        bullets: [
          '日历推算：下次经期前约 14 天，但周期不规律时误差较大',
          '宫颈黏液：排卵前可能变得清亮、湿润、有拉丝感',
          '基础体温：排卵后体温通常会轻微升高，适合回看趋势，不适合提前预测',
          '排卵试纸：检测尿液中的黄体生成素（LH）峰值，通常在强阳后 24–36 小时排卵',
        ],
      },
      {
        heading: '同房频率',
        body: '易孕期通常在排卵前 5 天到排卵后 1 天。备孕时可以隔天安排一次同房，不必精确到某个小时。压力过大反而会影响周期。',
      },
      {
        heading: '重要提醒',
        body: '这些方法都不能可靠避孕。如果不打算怀孕，请使用避孕套、短效避孕药等可靠的避孕方式，并咨询医生选择适合自己的方案。',
      },
    ],
    sources: ['ACOG：Fertility awareness-based methods', 'NHS：How to get pregnant'],
    updatedAt: '2026-11-02',
  },
  {
    id: 'sleep-and-pms',
    title: '经前情绪低落，不是你的错',
    summary: '认识 PMS 和更严重的 PMDD，以及能做的几件事。',
    category: 'care',
    emoji: '🫧',
    minutes: 4,
    sections: [
      {
        heading: 'PMS 是什么',
        body: '经前 1–2 周出现的情绪波动、易怒、焦虑、乳房胀痛、腹胀和食欲变化，通常在经期开始后缓解。多数人程度较轻，调整作息和饮食就能改善。',
      },
      {
        heading: '可以尝试的调整',
        bullets: [
          '固定睡眠时间，睡前减少屏幕和咖啡因',
          '规律的有氧运动，每周 3 次以上',
          '少盐、少酒，补充富含钙和镁的食物',
          '把重要决定尽量避开经前那几天',
          '和家人或朋友说出你的感受，而不是独自扛着',
        ],
      },
      {
        heading: '什么时候需要专业帮助',
        body: '如果经前情绪低落到影响工作、学习和关系，甚至出现明显的抑郁、绝望感，可能是 PMDD（经前烦躁障碍），需要妇科或精神心理科评估。这不是「想太多」，而是可以被治疗的状态。',
      },
    ],
    sources: ['ACOG：Premenstrual syndrome', 'NHS：Premenstrual syndrome (PMS)'],
    updatedAt: '2026-10-28',
  },
  {
    id: 'products-guide',
    title: '卫生巾、棉条、月经杯怎么选',
    summary: '没有最好的用品，只有更适合你当下场景的选择。',
    category: 'care',
    emoji: '🌸',
    minutes: 4,
    sections: [
      {
        heading: '优缺点速览',
        bullets: [
          '卫生巾：最容易上手，注意勤换、保持干爽；量大时夜里可选加长款',
          '卫生棉条：活动方便，但必须按时更换（不超过 8 小时），并留意中毒性休克综合征的罕见风险',
          '月经杯：可重复使用、经济，但需要练习放置和清洁消毒',
          '经期内裤：适合量少或作为备用，仍需按说明清洗',
        ],
      },
      {
        heading: '使用小提示',
        bullets: [
          '开封前检查包装是否完好，存放时保持干燥',
          '棉条选择适合自己流量的吸收量，不要为了「撑更久」选超大号',
          '月经杯每次倒空后用清水冲洗，经期结束后煮沸消毒',
          '出现瘙痒、异味或皮疹时停用并就医，不要自行用洗液冲洗',
        ],
      },
    ],
    sources: ['NHS：Sanitary products', 'ACOG：Toxic shock syndrome'],
    updatedAt: '2026-10-20',
  },
]

export function getArticle(id: string): Article | undefined {
  return ARTICLES.find((article) => article.id === id)
}

export function relatedArticles(article: Article, count = 2): Article[] {
  return ARTICLES.filter((item) => item.id !== article.id && item.category === article.category)
    .concat(ARTICLES.filter((item) => item.id !== article.id && item.category !== article.category))
    .slice(0, count)
}
