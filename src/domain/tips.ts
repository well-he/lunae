import type { Goal, Phase } from './types'
import type { ISODate } from '@/lib/date'

export interface Tip {
  tag: string
  title: string
  body: string
}

const MENSTRUAL: Tip[] = [
  {
    tag: '经期 · 暖一点',
    title: '给自己一杯温热的饮品',
    body: '红枣姜茶、温水都可以。今天少碰冰饮，腹部和脚踝注意保暖，能舒服不少。',
  },
  {
    tag: '经期 · 补一点铁',
    title: '把红肉、菠菜和豆类安排上',
    body: '经期会流失铁，瘦肉、动物肝脏、深绿叶菜和豆制品都是好选择，搭配维生素 C 吸收更好。',
  },
  {
    tag: '经期 · 慢一点',
    title: '允许自己今天低电量',
    body: '把剧烈运动换成散步或轻柔拉伸。如果痛经明显，热敷下腹部 15–20 分钟，通常能缓解。',
  },
  {
    tag: '经期 · 睡好一点',
    title: '今晚早点睡吧',
    body: '经期容易疲倦，比平时早半小时上床。睡前少刷手机，给身体一个真正的休息信号。',
  },
  {
    tag: '经期 · 记下来',
    title: '经量和疼痛值得被记录',
    body: '去医院时，「量多到一天换几次」「痛到影响上学上班」这类细节，比一句「很痛」有用得多。',
  },
]

const FOLLICULAR: Tip[] = [
  {
    tag: '卵泡期 · 精力回升',
    title: '身体正在回暖，动起来吧',
    body: '雌激素回升，精力和耐受度通常更好。可以安排力量训练、慢跑，或开始一个想坚持的小习惯。',
  },
  {
    tag: '卵泡期 · 好好吃饭',
    title: '蛋白质和新鲜蔬果多一点',
    body: '鸡蛋、鱼、豆制品配上应季蔬果，帮助身体为下一次周期做准备，也让情绪更稳。',
  },
  {
    tag: '卵泡期 · 皮肤状态',
    title: '这几天皮肤通常最省心',
    body: '如果经期容易长痘，卵泡期往往是最好的修护窗口。做好清洁和保湿就够了。',
  },
  {
    tag: '卵泡期 · 留意身体',
    title: '注意白带的变化',
    body: '接近排卵时，白带会变得清亮、有拉丝感，这是正常的生理信号，不必担心。',
  },
]

const FERTILE: Tip[] = [
  {
    tag: '易孕期 · 备孕',
    title: '这几天是备孕的关键窗口',
    body: '排卵前 5 天到排卵后 1 天受孕概率最高。如果正在备孕，可以隔天安排一次同房。',
  },
  {
    tag: '易孕期 · 观察',
    title: '记录白带和基础体温',
    body: '拉丝状白带、晨起基础体温轻微升高，都是排卵附近的参考信号，比单看日历更可靠。',
  },
  {
    tag: '易孕期 · 提醒',
    title: '易孕期 ≠ 安全期',
    body: '预测只能缩小范围，不能作为避孕依据。如果不打算怀孕，请采用可靠的避孕方式。',
  },
  {
    tag: '易孕期 · 状态',
    title: '这几天可能更有精神',
    body: '食欲和精力往往不错，也可能出现一侧小腹轻微胀痛。注意休息，不必过度紧张。',
  },
]

const OVULATION: Tip[] = [
  {
    tag: '排卵日 · 今天',
    title: '今天可能是排卵日',
    body: '如果正在备孕，今天是重点；如果只是记录，留意身体的变化就好——预测会有误差。',
  },
  {
    tag: '排卵日 · 温和运动',
    title: '适合中等强度的活动',
    body: '快走、瑜伽、游泳都不错。若出现明显腹痛或异常出血，先休息并留意是否需要就医。',
  },
  {
    tag: '排卵日 · 别焦虑',
    title: '预测不是考试',
    body: '压力会反过来影响周期。把预测当作参考线，而不是必须命中的日期。',
  },
]

const LUTEAL: Tip[] = [
  {
    tag: '黄体期 · 稳住情绪',
    title: '这几天情绪起伏很正常',
    body: '孕激素升高会带来烦躁、敏感或低落。允许自己有情绪，也把节奏放慢一点。',
  },
  {
    tag: '黄体期 · 少盐少咖啡因',
    title: '减轻乳房胀痛和水肿',
    body: '试着少一点盐、咖啡和奶茶，多喝水，多吃含镁的食物，如坚果、香蕉和深绿叶菜。',
  },
  {
    tag: '黄体期 · 睡够觉',
    title: '睡眠是 PMS 的缓冲垫',
    body: '固定上床时间，睡前调暗灯光、做几次深呼吸。睡眠好，经前的不适通常会轻一些。',
  },
  {
    tag: '黄体期 · 提前准备',
    title: '把卫生用品放进包里',
    body: '经期快到了，提前准备能少一点措手不及。也别忘了在日历里看看预测日期。',
  },
]

const UNKNOWN: Tip[] = [
  {
    tag: '从今天开始',
    title: '记录第一次经期，就有推算的起点',
    body: '点一下「大姨妈来了」，之后每次记录都会让预测更贴合你的节律。',
  },
  {
    tag: '慢慢来',
    title: '不需要一次记得很全',
    body: '经量、痛经、心情，任选一项记录都可以。坚持几个月，你会看到自己的模式。',
  },
]

const TIPS: Record<Phase, Tip[]> = {
  menstrual: MENSTRUAL,
  follicular: FOLLICULAR,
  fertile: FERTILE,
  ovulation: OVULATION,
  luteal: LUTEAL,
  unknown: UNKNOWN,
}

function hashDate(date: ISODate): number {
  let hash = 0
  for (let i = 0; i < date.length; i += 1) hash = (hash * 31 + date.charCodeAt(i)) >>> 0
  return hash
}

/** 按日期稳定轮换，同一天不会跳来跳去 */
export function dailyTip(phase: Phase, date: ISODate, goal: Goal): Tip {
  const pool = TIPS[phase] ?? UNKNOWN
  let index = hashDate(date) % pool.length
  if (phase === 'fertile' && goal !== 'conceive') index = (index + 1) % pool.length
  return pool[index]
}
