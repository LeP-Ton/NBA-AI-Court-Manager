import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import { Player, Team, PlayLog, ChatMessage, GameState } from './src/gameTypes.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Initialize Gemini Client
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.warn('⚠️ GEMINI_API_KEY is not defined in the environment. Game commentary will fall back to local rule-based generation until configured in Settings > Secrets.');
}

const ai = apiKey ? new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
}) : null;

// Roster Definition
const createLakersRoster = (): Player[] => [
  { id: 'lbj', name: '勒布朗-詹姆斯', number: '23', position: 'SF', rating: 95, stats: createEmptyStats(), isInjured: false },
  { id: 'ad', name: '安东尼-戴维斯', number: '3', position: 'C', rating: 94, stats: createEmptyStats(), isInjured: false },
  { id: 'dlo', name: '德安吉洛-拉塞尔', number: '1', position: 'PG', rating: 83, stats: createEmptyStats(), isInjured: false },
  { id: 'reaves', name: '奥斯汀-里夫斯', number: '15', position: 'SG', rating: 84, stats: createEmptyStats(), isInjured: false },
  { id: 'rui', name: '八村塁', number: '28', position: 'PF', rating: 81, stats: createEmptyStats(), isInjured: false },
  { id: 'wood', name: '克里斯蒂安-伍德', number: '35', position: 'PF', rating: 78, stats: createEmptyStats(), isInjured: false },
  { id: 'vincent', name: '盖布-文森特', number: '7', position: 'PG', rating: 76, stats: createEmptyStats(), isInjured: false },
  { id: 'hayes', name: '贾克森-海斯', number: '11', position: 'C', rating: 75, stats: createEmptyStats(), isInjured: false }
];

const createCelticsRoster = (): Player[] => [
  { id: 'tatum', name: '杰森-塔图姆', number: '0', position: 'SF', rating: 96, stats: createEmptyStats(), isInjured: false },
  { id: 'brown', name: '杰伦-布朗', number: '7', position: 'SG', rating: 92, stats: createEmptyStats(), isInjured: false },
  { id: 'holiday', name: '朱-霍勒迪', number: '4', position: 'PG', rating: 87, stats: createEmptyStats(), isInjured: false },
  { id: 'white', name: '德里克-怀特', number: '9', position: 'SG', rating: 86, stats: createEmptyStats(), isInjured: false },
  { id: 'porzingis', name: '克里斯塔普斯-波尔津吉斯', number: '8', position: 'C', rating: 88, stats: createEmptyStats(), isInjured: false },
  { id: 'horford', name: '阿尔-霍福德', number: '42', position: 'C', rating: 80, stats: createEmptyStats(), isInjured: false },
  { id: 'pritchard', name: '佩顿-普里查德', number: '11', position: 'PG', rating: 79, stats: createEmptyStats(), isInjured: false },
  { id: 'hauser', name: '萨姆-豪瑟', number: '30', position: 'SF', rating: 77, stats: createEmptyStats(), isInjured: false }
];

function createEmptyStats() {
  return {
    points: 0, rebounds: 0, assists: 0, blocks: 0, steals: 0,
    turnovers: 0, fouls: 0, fga: 0, fgm: 0, tpa: 0, tpm: 0
  };
}

// In-Memory Database for active sessions
const sessions = new Map<string, GameState>();

// Username pool for simulated Hupu comments
const HUPU_USERNAMES = [
  '詹皇威武23', '绿军铁粉0', '懂球帝老王', '洛城打铁匠', '獭兔今天拉了吗', '绝杀是不可能的', 
  '只看文字直播', '战术大师泰伦卢', '湖人总冠军', '波士顿荣耀', '奥尼尔奶奶也能进', '吹罚太软了',
  '老詹还能打十年', '浓眉支棱起来了', '华子最强硬', '理性讨论谁MVP', '季后赛见分晓'
];

const FUNNY_COMMENTS_POOL = [
  '这球要是换了我奶奶去防，防得也比这好！',
  '裁判是不是出门没带眼镜啊？这球也吹？',
  '湖人今天的防守像纸糊的，急死我了。',
  '塔图姆这手感，简直是西伯利亚级别的寒冷。',
  '老詹这年纪还能隔人暴扣，不服不行啊！',
  '完了完了，我的鸡腿堡要没了，买的绿军赢。',
  '打得好啊！这战术跑得真漂亮，主教练确实有两把刷子！',
  '这文字直播看得我手心全是汗，比看视频还紧张。'
];

function generateRandomComment(playerName?: string, isGoodPlay = true): string {
  if (playerName) {
    if (isGoodPlay) {
      const goodComms = [
        `${playerName}牛逼！！！这一球太硬了！`,
        `卧槽，${playerName}这球是怎么打进去的？强无敌！`,
        `还得是${playerName}啊，关键时刻定海神针！`,
        `把球给${playerName}就完事了，根本防不住！`
      ];
      return goodComms[Math.floor(Math.random() * goodComms.length)];
    } else {
      const badComms = [
        `${playerName}今天手感太冰了吧，在梦游吗？`,
        `求求你别乱投了，把球传给空位的队友不行吗，${playerName}？`,
        `${playerName}这防守漏人漏得像大海，怎么回事？`,
        `哎，${playerName}今天不在状态啊，赶紧换下去歇歇。`
      ];
      return badComms[Math.floor(Math.random() * badComms.length)];
    }
  }
  return FUNNY_COMMENTS_POOL[Math.floor(Math.random() * FUNNY_COMMENTS_POOL.length)];
}

// Math simulation core
function simulatePossession(
  game: GameState,
  mathEvents: string[]
): { playLog: Omit<PlayLog, 'id'> | null } {
  const attackerId = game.possession;
  const defenderId = game.possession === 'LAKERS' ? 'CELTICS' : 'LAKERS';

  const attackingTeam = game.possession === 'LAKERS' ? game.homeTeam : game.awayTeam;
  const defendingTeam = game.possession === 'LAKERS' ? game.awayTeam : game.homeTeam;

  // Active roster (filter out injured, or let's assume bench handles rotation automatically)
  const activeAttacking = attackingTeam.roster.filter(p => !p.isInjured);
  const activeDefending = defendingTeam.roster.filter(p => !p.isInjured);

  if (activeAttacking.length === 0 || activeDefending.length === 0) {
    return { playLog: null };
  }

  // Choose tactical weights based on strategy
  const stratAttacker = game.strategy[attackerId];
  const stratDefender = game.strategy[defenderId];

  // Select player who takes the possession
  // Base on ratings + tactical bias
  const playerWeights = activeAttacking.map(p => {
    let weight = p.rating - 60; // 75 rated gets 15, 95 rated gets 35
    if (stratAttacker === 'FEED_AD' && p.id === 'ad') weight += 30;
    if (stratAttacker === 'ISO_TATUM' && p.id === 'tatum') weight += 30;
    if (stratAttacker === '3PT_SHOOTING' && (p.id === 'dlo' || p.id === 'reaves')) weight += 15;
    if (stratAttacker === 'FIVE_OUT' && p.position === 'C') weight += 10;
    return Math.max(5, weight);
  });

  const sumWeights = playerWeights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * sumWeights;
  let shooterIndex = 0;
  for (let i = 0; i < playerWeights.length; i++) {
    roll -= playerWeights[i];
    if (roll <= 0) {
      shooterIndex = i;
      break;
    }
  }
  const shooter = activeAttacking[shooterIndex];

  // Determine assist potential
  const activePassers = activeAttacking.filter((_, idx) => idx !== shooterIndex);
  const passer = activePassers[Math.floor(Math.random() * activePassers.length)];

  // Outcome Roll
  // 1. Turnover: ~12% base
  // 2. Foul/Free throws: ~10%
  // 3. Shot attempt: ~78%
  const outcomeRoll = Math.random();
  let paceFactor = 1.0;
  if (stratAttacker === 'RUN_AND_GUN') paceFactor = 1.2;
  if (stratAttacker === 'GRIT_AND_GRIND') paceFactor = 0.8;

  const secondsElapsed = Math.floor((15 + Math.random() * 15) / paceFactor);
  game.timeLeftSeconds = Math.max(0, game.timeLeftSeconds - secondsElapsed);

  let playLog: Omit<PlayLog, 'id'> | null = null;

  if (outcomeRoll < 0.12) {
    // Turnover!
    shooter.stats.turnovers += 1;
    // Roll for defender steal
    const stealer = activeDefending[Math.floor(Math.random() * activeDefending.length)];
    stealer.stats.steals += 1;
    game.possession = defenderId; // Change possession

    mathEvents.push(`TURNOVER: ${shooter.name} 传球失误，被 ${stealer.name} 抢断。`);
    playLog = {
      quarter: game.currentQuarter,
      timeLeft: formatTimeLeft(game.timeLeftSeconds),
      scoreStr: `${game.homeTeam.score} - ${game.awayTeam.score}`,
      text: `${shooter.name}在传球时出现低级失误！直接传到了${stealer.name}的手里，${defendingTeam.name}发动反击！`,
      commentary: '',
      type: 'TURNOVER',
      teamId: attackerId,
      playerName: shooter.name
    };
  } else if (outcomeRoll < 0.20) {
    // Foul on defender during shot or drive
    const fouler = activeDefending[Math.floor(Math.random() * activeDefending.length)];
    fouler.stats.fouls += 1;

    // Free throws
    const ftCount = Math.random() > 0.15 ? 2 : 3;
    let ftMade = 0;
    const ftPercentage = shooter.rating / 115; // e.g. 90 rating gets ~78%
    for (let f = 0; f < ftCount; f++) {
      if (Math.random() < ftPercentage) {
        ftMade++;
      }
    }
    shooter.stats.points += ftMade;
    attackingTeam.score += ftMade;

    mathEvents.push(`FOUL: ${fouler.name} 犯规，${shooter.name} 罚球 ${ftCount} 罚 ${ftMade} 中。`);
    
    // Add random comments
    if (Math.random() < 0.3) {
      game.liveChat.push(createMockComment(fouler.name, false));
    }

    playLog = {
      quarter: game.currentQuarter,
      timeLeft: formatTimeLeft(game.timeLeftSeconds),
      scoreStr: `${game.homeTeam.score} - ${game.awayTeam.score}`,
      text: `${shooter.name}持球强杀内线！${fouler.name}躲闪不及直接打手犯规，裁判哨响！${shooter.name}站上罚球线，${ftCount}罚${ftMade}中。`,
      commentary: '',
      type: 'SCORE',
      teamId: attackerId,
      playerName: shooter.name
    };
    game.possession = defenderId;
  } else {
    // Shot attempt
    let isThree = Math.random() < 0.35; // 35% base 3pt rate
    if (stratAttacker === '3PT_SHOOTING' || stratAttacker === 'FIVE_OUT') isThree = Math.random() < 0.50;
    if (stratAttacker === 'FEED_AD' && shooter.id === 'ad') isThree = false;

    shooter.stats.fga += 1;
    if (isThree) shooter.stats.tpa += 1;

    // Shot percentage calculation
    let hitChance = 0.45; // base 2pt FG%
    if (isThree) hitChance = 0.35; // base 3pt FG%

    // Modify hitChance by shooter rating, defender team rating, and strategy
    const shooterRatingBonus = (shooter.rating - 80) * 0.006; // rating 95 adds +9%
    hitChance += shooterRatingBonus;

    if (stratDefender === 'FULL_COURT_PRESS') hitChance -= 0.03; // pressure affects shot
    if (game.morale[attackerId] > game.morale[defenderId]) hitChance += 0.02; // morale bonus

    const isHit = Math.random() < hitChance;

    if (isHit) {
      const pointsScored = isThree ? 3 : 2;
      shooter.stats.points += pointsScored;
      shooter.stats.fgm += 1;
      if (isThree) shooter.stats.tpm += 1;
      attackingTeam.score += pointsScored;

      // Morale boost
      game.morale[attackerId] = Math.min(100, game.morale[attackerId] + 2);
      game.morale[defenderId] = Math.max(10, game.morale[defenderId] - 1);

      // Assist? ~60% of made shots have assists
      let assistedText = '';
      if (Math.random() < 0.60) {
        passer.stats.assists += 1;
        assistedText = `（${passer.name} 妙传助攻）`;
        mathEvents.push(`SCORE: ${shooter.name} 命中 ${isThree ? '3' : '2'}分球。助攻: ${passer.name}。`);
      } else {
        mathEvents.push(`SCORE: ${shooter.name} 单打 命中 ${isThree ? '3' : '2'}分球。`);
      }

      playLog = {
        quarter: game.currentQuarter,
        timeLeft: formatTimeLeft(game.timeLeftSeconds),
        scoreStr: `${game.homeTeam.score} - ${game.awayTeam.score}`,
        text: `${shooter.name}${isThree ? '在外线三分线外接球，手起刀落' : '带球杀入禁区，一个写意的急停中距离跳投'}！空中划过一道完美的弧线... 球空心入网！${pointsScored}分到手！${assistedText}`,
        commentary: '',
        type: 'SCORE',
        teamId: attackerId,
        playerName: shooter.name
      };
      game.possession = defenderId;
    } else {
      // Miss!
      // Blocked? ~8% of missed shots get blocked
      const isBlocked = Math.random() < 0.08;
      let blockedText = '';
      if (isBlocked) {
        const blocker = activeDefending[Math.floor(Math.random() * activeDefending.length)];
        blocker.stats.blocks += 1;
        blockedText = ` 被 ${blocker.name} 迎面大帽！`;
        mathEvents.push(`MISS: ${shooter.name} 的投篮被 ${blocker.name} 封盖。`);
      } else {
        mathEvents.push(`MISS: ${shooter.name} 的投篮弹筐而出。`);
      }

      // Rebound: Defending team has ~75% chance, Attacking team has ~25% (offensive rebound)
      const reboundRoll = Math.random();
      const defRebChance = 0.75 + (stratDefender === 'GRIT_AND_GRIND' ? 0.05 : 0);
      const isDefRebound = reboundRoll < defRebChance;

      let rebounder: Player;
      if (isDefRebound) {
        rebounder = activeDefending[Math.floor(Math.random() * activeDefending.length)];
        rebounder.stats.rebounds += 1;
        game.possession = defenderId; // possession shifts
        mathEvents.push(`REBOUND: ${rebounder.name} 拿到防守篮板。`);
      } else {
        rebounder = activeAttacking[Math.floor(Math.random() * activeAttacking.length)];
        rebounder.stats.rebounds += 1;
        // possession stays with attacker, clock ticks slightly
        game.timeLeftSeconds = Math.max(0, game.timeLeftSeconds - 5);
        mathEvents.push(`REBOUND: ${rebounder.name} 抢到进攻篮板，二次进攻！`);
      }

      playLog = {
        quarter: game.currentQuarter,
        timeLeft: formatTimeLeft(game.timeLeftSeconds),
        scoreStr: `${game.homeTeam.score} - ${game.awayTeam.score}`,
        text: `${shooter.name}${isThree ? '尝试一记高难度三分远射' : '突破强攻上篮'}${blockedText}！弹筐而出，偏了！空中一片混战，${rebounder.name}旱地拔葱高高跃起，一把将篮板球收入怀中！${isDefRebound ? '防守篮板！' : '进攻篮板，湖人拿到二次进攻机会！'}`,
        commentary: '',
        type: 'MISS',
        teamId: isDefRebound ? defenderId : attackerId,
        playerName: shooter.name
      };
    }
  }

  // Random Injury Event Trigger (~0.8% chance per play segment)
  if (Math.random() < 0.008) {
    const injuredTeam = Math.random() < 0.5 ? game.homeTeam : game.awayTeam;
    const activeRoster = injuredTeam.roster.filter(p => !p.isInjured);
    if (activeRoster.length > 5) {
      const injuredPlayer = activeRoster[Math.floor(Math.random() * activeRoster.length)];
      injuredPlayer.isInjured = true;
      // Mark injury duration for simulated engine or log
      mathEvents.push(`INJURY: ${injuredPlayer.name} 受伤倒地，本场比赛无法继续！`);
      game.liveChat.push({
        id: Math.random().toString(),
        username: HUPU_USERNAMES[Math.floor(Math.random() * HUPU_USERNAMES.length)],
        avatarColor: getRandomColor(),
        text: `我的天，${injuredPlayer.name}受伤了！这也太悲剧了，希望无大碍啊。`,
        timeStr: formatTimeLeft(game.timeLeftSeconds),
        votes: Math.floor(Math.random() * 50) + 10
      });

      playLog = {
        quarter: game.currentQuarter,
        timeLeft: formatTimeLeft(game.timeLeftSeconds),
        scoreStr: `${game.homeTeam.score} - ${game.awayTeam.score}`,
        text: `🚨 场上出现突发状况！${injuredPlayer.name}在刚刚的一次对抗中失去重心重重摔倒在地，手捂着膝盖显得极其痛苦！比赛被迫中断，担架和队医已经抬了上来，本场比赛他无法继续坚持了！`,
        commentary: '',
        type: 'INJURY',
        teamId: injuredTeam.id,
        playerName: injuredPlayer.name
      };
    }
  }

  return { playLog };
}

function formatTimeLeft(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function createMockComment(playerName?: string, isGood = true): ChatMessage {
  return {
    id: Math.random().toString(),
    username: HUPU_USERNAMES[Math.floor(Math.random() * HUPU_USERNAMES.length)],
    avatarColor: getRandomColor(),
    text: generateRandomComment(playerName, isGood),
    timeStr: '刚刚',
    votes: Math.floor(Math.random() * 80)
  };
}

function getRandomColor(): string {
  const colors = ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#6366F1', '#8B5CF6', '#EC4899'];
  return colors[Math.floor(Math.random() * colors.length)];
}

// Tick Game (Simulates 1-2 minutes of game time)
async function runGameTick(game: GameState, userActionText?: string): Promise<PlayLog[]> {
  if (game.isGameOver) return [];

  const initialTimeLeft = game.timeLeftSeconds;
  const targetTimeLeft = Math.max(0, initialTimeLeft - (60 + Math.floor(Math.random() * 60))); // simulate around 60-120 seconds

  const newLogs: PlayLog[] = [];
  const mathEvents: string[] = [];

  if (userActionText) {
    mathEvents.push(`USER COMMAND (${game.userRole}): "${userActionText}"`);
  }

  // Possession simulation loop
  while (game.timeLeftSeconds > targetTimeLeft && !game.isGameOver) {
    const { playLog } = simulatePossession(game, mathEvents);
    if (playLog) {
      const fullLog: PlayLog = {
        ...playLog,
        id: Math.random().toString()
      };
      newLogs.push(fullLog);
    }

    // Check quarter end
    if (game.timeLeftSeconds <= 0) {
      if (game.currentQuarter < 4) {
        game.currentQuarter += 1;
        game.timeLeftSeconds = 720; // 12 mins
        game.homeTeam.timeoutsLeft = Math.min(7, game.homeTeam.timeoutsLeft + 2);
        game.awayTeam.timeoutsLeft = Math.min(7, game.awayTeam.timeoutsLeft + 2);

        const endQuarterLog: PlayLog = {
          id: Math.random().toString(),
          quarter: game.currentQuarter - 1,
          timeLeft: '0:00',
          scoreStr: `${game.homeTeam.score} - ${game.awayTeam.score}`,
          text: `🔔 随着终场哨声响起，第 ${game.currentQuarter - 1} 节比赛正式结束！两队稍作修整，准备迎来更加精彩的下一节对抗！`,
          commentary: '',
          type: 'SYSTEM'
        };
        newLogs.push(endQuarterLog);
        break; // break loop to let the user see quarter breaks
      } else {
        // Quarter 4 is over! Check for tie
        if (game.homeTeam.score === game.awayTeam.score) {
          game.currentQuarter += 1; // Overtime
          game.timeLeftSeconds = 300; // 5 mins OT
          const otLog: PlayLog = {
            id: Math.random().toString(),
            quarter: game.currentQuarter - 1,
            timeLeft: '0:00',
            scoreStr: `${game.homeTeam.score} - ${game.awayTeam.score}`,
            text: `🔥 常规时间结束！双方比分战平，比赛进入白热化的加时赛（OT）！5分钟终极对决开启！`,
            commentary: '',
            type: 'SYSTEM'
          };
          newLogs.push(otLog);
          break;
        } else {
          // Game truly over
          game.isGameOver = true;
          const gameOverLog: PlayLog = {
            id: Math.random().toString(),
            quarter: game.currentQuarter,
            timeLeft: '0:00',
            scoreStr: `${game.homeTeam.score} - ${game.awayTeam.score}`,
            text: `🏆 嘟——！！！全场比赛结束的哨声吹响！最终比分锁定在 ${game.homeTeam.score} 对 ${game.awayTeam.score}。恭喜 ${game.homeTeam.score > game.awayTeam.score ? game.homeTeam.name : game.awayTeam.name} 赢得了本场宿命之战的胜利！`,
            commentary: '',
            type: 'SYSTEM'
          };
          newLogs.push(gameOverLog);
          break;
        }
      }
    }
  }

  // Prepend user action feedback if any
  if (userActionText) {
    const actLog: PlayLog = {
      id: Math.random().toString(),
      quarter: game.currentQuarter,
      timeLeft: formatTimeLeft(game.timeLeftSeconds),
      scoreStr: `${game.homeTeam.score} - ${game.awayTeam.score}`,
      text: `📢 玩家行动: [${game.userRole === 'GM' ? '总经理' : game.userRole === 'COACH' ? '主教练' : '场边观众'}] 下达指示：“${userActionText}”`,
      commentary: '',
      type: 'EVENT'
    };
    newLogs.unshift(actLog);
  }

  // Integrate Gemini to make the logs incredibly flavorful!
  if (ai && newLogs.length > 0) {
    try {
      // Build a prompt summarizing the mathematical events of this tick
      const prompt = `
你是一款高度专业且幽默的NBA文字直播AI评论员。你正在模拟一场湖人（Lakers）对阵凯尔特人（Celtics）的历史级别大战。
当前游戏阶段：第${game.currentQuarter}节，剩余时间约${formatTimeLeft(game.timeLeftSeconds)}，比分：湖人 ${game.homeTeam.score} - 凯尔特人 ${game.awayTeam.score}。
玩家角色为：${game.userRole === 'GM' ? '球队总经理' : game.userRole === 'COACH' ? '主教练' : '狂热观众'}，属于${game.userTeam === 'LAKERS' ? '湖人' : '凯尔特人'}。
玩家刚刚下达的操作指令是："${userActionText || '无直接指令'}"。

刚才一分钟内发生的数据层面的数学模拟事件如下：
${mathEvents.join('\n')}

请根据上述数学事件与玩家指令，生成一次“虎扑App”文字直播式的总结刷新包。请严格返回一个JSON格式数据，内容如下，不得包含任何 Markdown 外壳（如 \`\`\`json 标记，直接返回 JSON 内容，首尾必须是花括号）：

{
  "liveTexts": [
    // 针对 newLogs 中的每一个关键进球、失误或犯规日志，生成一句极其生动、极具现场张力、富有NBA梗和热血的中文现场解说词。
    // 解说词中需保留原日志中的球员名字，但可以极大丰富细节。
    // 注意：数组长度必须和输入的实际战术事件数量匹配（如果有${newLogs.filter(l => l.type === 'SCORE' || l.type === 'MISS' || l.type === 'TURNOVER' || l.type === 'INJURY').length}个关键事件，请生成对应个描述，写出极富动感和细节的球赛直播句子）。
  ],
  "tacticalEvaluation": "针对本阶段两队战术博弈的深度复盘和专业点评（字数100字左右），要重点提及玩家的指令是否生效、场上的伤病或防守漏洞，语气要像苏群或杨毅等知名解说员，专业、辣评、带点调侃。",
  "hotComments": [
    // 生成3-4条搞笑、神吐槽、带节奏或疯狂吹捧的“虎扑JRs热评”，每条包含：
    // { "username": "用户昵称", "text": "热评内容（带有一些虎JRs的特色黑话和表情梗，如：卧虎、绿凯、老詹、獭兔、打铁、拉胯等）", "votes": 点赞数 }
  ]
}
`;

      const geminiResponse = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json'
        }
      });

      const rawText = geminiResponse.text;
      if (rawText) {
        const parsed = JSON.parse(rawText);

        // Map liveTexts back to the respective logs in newLogs
        let textIndex = 0;
        newLogs.forEach(log => {
          if (log.type === 'SCORE' || log.type === 'MISS' || log.type === 'TURNOVER' || log.type === 'INJURY') {
            if (parsed.liveTexts && parsed.liveTexts[textIndex]) {
              log.text = parsed.liveTexts[textIndex];
              textIndex++;
            }
          }
        });

        if (parsed.tacticalEvaluation) {
          game.tacticalEvaluation = parsed.tacticalEvaluation;
        }

        if (parsed.hotComments && Array.isArray(parsed.hotComments)) {
          parsed.hotComments.forEach((c: any) => {
            game.liveChat.push({
              id: Math.random().toString(),
              username: c.username || '匿名JRs',
              avatarColor: getRandomColor(),
              text: c.text || '战术打得好！',
              timeStr: formatTimeLeft(game.timeLeftSeconds),
              votes: c.votes || Math.floor(Math.random() * 50)
            });
          });
        }
      }
    } catch (err) {
      console.error('Error in Gemini generation, falling back to basic logs:', err);
      // Fallback comments
      game.liveChat.push(createMockComment(undefined, true));
      game.tacticalEvaluation = "由于前方战术卫星信号波动，专家点评正在连接中。两队目前在内线拼抢激烈，防守细节决定成败。";
    }
  } else {
    // If no AI key, generate basic fallback evaluation and comments
    game.liveChat.push(createMockComment(undefined, true));
    game.tacticalEvaluation = `双方在这一阶段打出了高强度的身体对抗。湖人策略: ${game.strategy.LAKERS}，凯尔特人策略: ${game.strategy.CELTICS}。防守端的强度将成为赢得本场比赛的关键。`;
  }

  // Prepend all new playlogs to game logs (to show latest on top, or append depending on UI view)
  game.logs = [...newLogs, ...game.logs];

  // Cap liveChat to 40 items to prevent bloat
  if (game.liveChat.length > 40) {
    game.liveChat = game.liveChat.slice(game.liveChat.length - 40);
  }

  return newLogs;
}

// REST API Definition
const app = express();
app.use(express.json());

// Initialize a new game
app.post('/api/game/init', (req, res) => {
  const { userRole, userTeam } = req.body;
  if (!userRole || !userTeam) {
    return res.status(400).json({ error: 'userRole and userTeam are required' });
  }

  const id = Math.random().toString(36).substring(2, 10);
  const homeTeam: Team = {
    id: 'LAKERS',
    name: '洛杉矶湖人',
    abbreviation: 'LAL',
    primaryColor: '#FDB927',
    secondaryColor: '#552583',
    score: 0,
    timeoutsLeft: 7,
    roster: createLakersRoster()
  };

  const awayTeam: Team = {
    id: 'CELTICS',
    name: '波士顿凯尔特人',
    abbreviation: 'BOS',
    primaryColor: '#007A33',
    secondaryColor: '#BA9653',
    score: 0,
    timeoutsLeft: 7,
    roster: createCelticsRoster()
  };

  const game: GameState = {
    id,
    userRole,
    userTeam,
    currentQuarter: 1,
    timeLeftSeconds: 720,
    homeTeam,
    awayTeam,
    possession: 'LAKERS',
    logs: [
      {
        id: 'start',
        quarter: 1,
        timeLeft: '12:00',
        scoreStr: '0 - 0',
        text: `🏀 两队球员已经步入球场！洛杉矶湖人坐镇主场，迎战宿敌波士顿凯尔特人！黄绿大战一触即发！裁判抱着皮球走向场地中央，双方先发五虎跳球就位，比赛正式拉开大幕！`,
        commentary: '今天的两家豪门皆是主力尽出。詹姆斯和戴维斯搭档内线双塔，而凯尔特人则依靠双探花组合进行高速攻防转换。玩家将扮演的角色将很大程度决定场上战术的调整。',
        type: 'SYSTEM'
      }
    ],
    isGameOver: false,
    isPaused: false,
    strategy: {
      LAKERS: 'DEFAULT',
      CELTICS: 'DEFAULT'
    },
    morale: {
      LAKERS: 50,
      CELTICS: 50
    },
    liveChat: [
      { id: '1', username: '湖人名宿科比', avatarColor: '#552583', text: '黄绿大战！经典的对决，兄弟们，湖人总冠军！', timeStr: '12:00', votes: 120 },
      { id: '2', username: '绿军老派灵魂', avatarColor: '#007A33', text: '波士顿会带走胜利的，看杰森塔图姆今天的超神表演。', timeStr: '12:00', votes: 85 }
    ],
    tacticalEvaluation: '双方处于开场试探阶段，各位置对位均衡，比赛防守张力拉满。'
  };

  sessions.set(id, game);
  res.json(game);
});

// Retrieve specific game state
app.get('/api/game/:id', (req, res) => {
  const game = sessions.get(req.params.id);
  if (!game) {
    return res.status(404).json({ error: 'Game session not found' });
  }
  res.json(game);
});

// Simulate 1 minute (Tick)
app.post('/api/game/:id/tick', async (req, res) => {
  const game = sessions.get(req.params.id);
  if (!game) {
    return res.status(404).json({ error: 'Game session not found' });
  }

  if (game.isGameOver) {
    return res.status(400).json({ error: 'Game is already over' });
  }

  try {
    const newLogs = await runGameTick(game);
    res.json({ game, newLogs });
  } catch (error) {
    console.error('Error ticking game:', error);
    res.status(500).json({ error: 'Failed to simulate play segment' });
  }
});

// Handle user text dialog action / decision
app.post('/api/game/:id/action', async (req, res) => {
  const game = sessions.get(req.params.id);
  const { actionText } = req.body;

  if (!game) {
    return res.status(404).json({ error: 'Game session not found' });
  }

  if (!actionText) {
    return res.status(400).json({ error: 'actionText is required' });
  }

  try {
    // Process text-based strategies. If user says something specific, we adjust mathematical configurations
    const normalizedText = actionText.toLowerCase();

    // Game master/coach logic parsed server side
    if (game.userRole === 'COACH') {
      if (normalizedText.includes('詹姆斯') || normalizedText.includes('james') || normalizedText.includes('老詹')) {
        game.strategy.LAKERS = 'DEFAULT';
      }
      if (normalizedText.includes('戴维斯') || normalizedText.includes('ad') || normalizedText.includes('浓眉')) {
        game.strategy.LAKERS = 'FEED_AD';
      }
      if (normalizedText.includes('三分') || normalizedText.includes('3分') || normalizedText.includes('投射')) {
        game.strategy.LAKERS = '3PT_SHOOTING';
      }
      if (normalizedText.includes('防守') || normalizedText.includes('锁死') || normalizedText.includes('肉搏')) {
        game.strategy.LAKERS = 'GRIT_AND_GRIND';
      }
      if (normalizedText.includes('快攻') || normalizedText.includes('跑轰') || normalizedText.includes('提速')) {
        game.strategy.LAKERS = 'RUN_AND_GUN';
      }

      // Celtics specific if they chose Celtics coach
      if (normalizedText.includes('塔图姆') || normalizedText.includes('tatum')) {
        game.strategy.CELTICS = 'ISO_TATUM';
      }
      if (normalizedText.includes('五门') || normalizedText.includes('空间') || normalizedText.includes('5门')) {
        game.strategy.CELTICS = 'FIVE_OUT';
      }
      if (normalizedText.includes('全场紧逼') || normalizedText.includes('包夹')) {
        game.strategy.CELTICS = 'FULL_COURT_PRESS';
      }
    } else if (game.userRole === 'GM') {
      // General manager adjusts morale and chemistry
      if (normalizedText.includes('鼓舞') || normalizedText.includes('加油') || normalizedText.includes('动员')) {
        game.morale[game.userTeam] = Math.min(100, game.morale[game.userTeam] + 15);
      }
      if (normalizedText.includes('交易') || normalizedText.includes('换人')) {
        // Trade event simulation (morally shake other team or increase local bench efficiency slightly)
        game.morale[game.userTeam] = Math.max(10, game.morale[game.userTeam] - 5); // trade rumors cause friction
      }
    }

    // Tick the simulation immediately following user action to show direct impact!
    const newLogs = await runGameTick(game, actionText);
    res.json({ game, newLogs });
  } catch (error) {
    console.error('Error handling player action:', error);
    res.status(500).json({ error: 'Failed to process player action' });
  }
});

// Call timeout
app.post('/api/game/:id/timeout', (req, res) => {
  const game = sessions.get(req.params.id);
  const { teamId } = req.body;

  if (!game) {
    return res.status(404).json({ error: 'Game session not found' });
  }

  const team = teamId === 'LAKERS' ? game.homeTeam : game.awayTeam;
  if (team.timeoutsLeft <= 0) {
    return res.status(400).json({ error: 'No timeouts left' });
  }

  team.timeoutsLeft -= 1;
  const timeoutLog: PlayLog = {
    id: Math.random().toString(),
    quarter: game.currentQuarter,
    timeLeft: formatTimeLeft(game.timeLeftSeconds),
    scoreStr: `${game.homeTeam.score} - ${game.awayTeam.score}`,
    text: `🛑 ${team.name} 叫了暂停！主教练走上场内，召集球员重新部署战术策略。场边啦啦队登场表演，现场音乐响起！`,
    commentary: `暂停期间，${team.name}可能会针对目前的进攻战术进行调整。玩家可以在此时提出明确的教练指示，随后继续比赛。`,
    type: 'TIMEOUT',
    teamId: teamId
  };

  // Adjust morale and strategy slightly on timeout
  game.morale[teamId] = Math.min(100, game.morale[teamId] + 5);
  game.logs = [timeoutLog, ...game.logs];

  res.json(game);
});

// Handle serving the app
const isProd = process.env.NODE_ENV === 'production';
if (!isProd) {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'custom'
  });
  app.use(vite.middlewares);
  
  app.use('*', async (req, res, next) => {
    const url = req.originalUrl;
    try {
      let template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
      template = await vite.transformIndexHtml(url, template);
      res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
} else {
  // Production serving of static dist files
  app.use(express.static(path.resolve(__dirname, 'dist')));
  app.get('*', (req, res) => {
    res.sendFile(path.resolve(__dirname, 'dist/index.html'));
  });
}

const port = 3000;
app.listen(port, '0.0.0.0', () => {
  console.log(`Server is running at http://0.0.0.0:${port}`);
});
