import { useState, useEffect, useRef } from 'react';
import { 
  Flame, Play, RotateCcw, Trophy, Send, MessageSquare, Users, 
  BarChart3, Activity, Award, ShieldAlert, Sparkles, TrendingUp, 
  ThumbsUp, Timer, ChevronRight, HelpCircle, AlertTriangle
} from 'lucide-react';
import { GameState, PlayLog, Player, Team } from './gameTypes';

const formatTimeLeft = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
};

export default function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionText, setActionText] = useState('');
  const [activeTab, setActiveTab] = useState<'LIVE' | 'STATS' | 'TACTICS' | 'CHAT'>('LIVE');
  const [selectedRole, setSelectedRole] = useState<'GM' | 'COACH' | 'SPECTATOR'>('COACH');
  const [selectedTeam, setSelectedTeam] = useState<'LAKERS' | 'CELTICS'>('LAKERS');
  const [systemMessage, setSystemMessage] = useState<string | null>(null);

  const logsEndRef = useRef<HTMLDivElement>(null);

  // Auto scroll to latest logs when they update
  useEffect(() => {
    if (activeTab === 'LIVE') {
      logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [gameState?.logs, activeTab]);

  // Initial setup: try to restore session or leave blank to show lobby
  const initGame = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/game/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userRole: selectedRole, userTeam: selectedTeam })
      });
      const data = await response.json();
      if (data.error) {
        setSystemMessage(data.error);
      } else {
        setGameState(data);
        setSystemMessage(null);
      }
    } catch (err) {
      console.error(err);
      setSystemMessage('无法连接至服务器，请检查开发服务器状态。');
    } finally {
      setLoading(false);
    }
  };

  // Simulates 1 minute of game time (Tick)
  const handleTick = async () => {
    if (!gameState || gameState.isGameOver || loading) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/game/${gameState.id}/tick`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await response.json();
      if (data.error) {
        setSystemMessage(data.error);
      } else {
        setGameState(data.game);
        setSystemMessage(null);
      }
    } catch (err) {
      console.error(err);
      setSystemMessage('模拟失败，请稍后重试。');
    } finally {
      setLoading(false);
    }
  };

  // Submits a custom text action or comment
  const handleAction = async (customText?: string) => {
    const textToSend = customText || actionText;
    if (!gameState || !textToSend.trim() || loading) return;
    
    setLoading(true);
    if (!customText) setActionText('');
    
    try {
      const response = await fetch(`/api/game/${gameState.id}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionText: textToSend })
      });
      const data = await response.json();
      if (data.error) {
        setSystemMessage(data.error);
      } else {
        setGameState(data.game);
        setSystemMessage(null);
      }
    } catch (err) {
      console.error(err);
      setSystemMessage('指令发送失败，请稍后重试。');
    } finally {
      setLoading(false);
    }
  };

  // Calls timeout for a specific team
  const handleTimeout = async (teamId: 'LAKERS' | 'CELTICS') => {
    if (!gameState || loading) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/game/${gameState.id}/timeout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamId })
      });
      const data = await response.json();
      if (response.ok) {
        setGameState(data);
        setSystemMessage(null);
      } else {
        setSystemMessage(data.error || '无法叫暂停');
      }
    } catch (err) {
      console.error(err);
      setSystemMessage('网络错误，叫暂停失败');
    } finally {
      setLoading(false);
    }
  };

  // Interactive quick action options based on role
  const getQuickActions = () => {
    if (selectedRole === 'COACH') {
      const isUserLakers = selectedTeam === 'LAKERS';
      return [
        { label: isUserLakers ? '拉开单打 (詹皇突破)' : '拉开单打 (獭兔主攻)', action: isUserLakers ? '把球给勒布朗，拉开单打内线！' : '全员拉开，让塔图姆面对防守执行单打！' },
        { label: isUserLakers ? '内线猛攻 (浓眉硬凿)' : '五外空间 (三分飙射)', action: isUserLakers ? '传球给戴维斯，低位单打，全力猛凿内线！' : '摆出五外空间阵容，传导球寻找外线三分空位，疯狂出手！' },
        { label: '提升防守强度 (肉搏战术)', action: '所有人提升防守对抗强度，贴身缠绕，进行肉搏防守！' },
        { label: '提速快攻 (疯狂轰炸)', action: '拿下篮板立刻推反击，打快攻转换，提速疯狂轰炸对方篮筐！' }
      ];
    }
    if (selectedRole === 'GM') {
      return [
        { label: '更衣室激情鼓舞士气', action: '总经理走入更衣室/场边发表慷慨激昂的动员，大声鼓励小伙子们，提升球队斗志和凝聚力！' },
        { label: '放出重磅交易流言', action: '放出更衣室交易传闻，敲打部分状态低迷的球员，刺激他们的竞争欲望！' },
        { label: '要求球员保持健康与专注', action: '要求核心球员在场上保持头脑冷静，减少无谓犯规，全力保持身体健康！' }
      ];
    }
    return [
      { label: '痛斥黑哨 (主队被打手)', action: '怒吼：这球打手这么明显都不吹？裁判今天出门没带眼睛吗！黑哨！' },
      { label: '高呼：湖人总冠军！', action: '激动高呼：卧虎总冠军！老詹统治比赛，浓眉制霸内线！' },
      { label: '高呼：绿凯波士顿荣耀！', action: '激动高呼：北岸花园的荣耀！杰伦杰森给爷冲，绿军才是东道主！' },
      { label: '吐槽：双探花太拉胯了', action: '嘲讽道：双探花今天手感是西伯利亚带过来的吗？投篮打铁砸歪篮筐了！' }
    ];
  };

  // Upvote a comment in virtual forum
  const handleVoteComment = (commentId: string) => {
    if (!gameState) return;
    const updatedChat = gameState.liveChat.map(c => {
      if (c.id === commentId) {
        return { ...c, votes: c.votes + 1 };
      }
      return c;
    });
    setGameState({ ...gameState, liveChat: updatedChat });
  };

  // Game setup view (Lobby)
  if (!gameState) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between" id="lobby_container">
        {/* Hupu Header Decoration */}
        <header className="bg-[#EF4444] text-white py-4 px-6 shadow-md flex justify-between items-center border-b border-red-600" id="lobby_header">
          <div className="flex items-center space-x-3">
            <span className="bg-white text-[#EF4444] font-black px-2 py-0.5 rounded text-lg tracking-wider">HUPU</span>
            <span className="font-bold text-lg tracking-wide">NBA 经理人 AI 模拟器</span>
          </div>
          <div className="text-xs text-red-100 hidden sm:block">AI即平台 • 1分钟文字直播模拟</div>
        </header>

        {/* Lobby Body */}
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 flex flex-col justify-center" id="lobby_main">
          <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6 md:p-8 shadow-2xl relative overflow-hidden">
            {/* Visual background gradient glow */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-red-500/10 rounded-full blur-3xl"></div>
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-yellow-500/5 rounded-full blur-3xl"></div>

            <div className="text-center mb-8 relative z-10">
              <div className="inline-flex items-center justify-center p-3 bg-red-500/10 rounded-full text-[#EF4444] mb-3">
                <Flame size={40} className="animate-pulse" />
              </div>
              <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight mb-2">黄绿宿敌大战 模拟舱</h1>
              <p className="text-slate-400 text-sm max-w-lg mx-auto leading-relaxed">
                在这里，大模型不仅仅是对话框，更是你的整个游戏运行平台。
                你将作为游戏的核心决策者，通过与AI下达战术口令，在模拟出的虎扑文字直播界面中即时刷新比赛态势！
              </p>
            </div>

            {/* Config Box */}
            <div className="space-y-6 max-w-xl mx-auto relative z-10">
              {/* Select Role */}
              <div>
                <label className="block text-slate-300 font-bold text-sm mb-3 flex items-center space-x-2">
                  <Users size={16} className="text-red-400" />
                  <span>选择你的参赛身份 (Role)</span>
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: 'COACH', name: '主教练', desc: '临场战术、暂停调整' },
                    { id: 'GM', name: '总经理', desc: '士气动员、更衣室管理' },
                    { id: 'SPECTATOR', name: '热心观众', desc: '弹幕互动、吐槽吹捧' }
                  ].map(role => (
                    <button
                      key={role.id}
                      id={`role_btn_${role.id.toLowerCase()}`}
                      onClick={() => setSelectedRole(role.id as any)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        selectedRole === role.id 
                          ? 'bg-[#EF4444]/15 border-[#EF4444] text-white shadow-lg' 
                          : 'bg-slate-800/50 border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                      }`}
                    >
                      <div className="font-bold text-sm mb-1">{role.name}</div>
                      <div className="text-[10px] opacity-80 leading-normal hidden sm:block">{role.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Select Team affiliation */}
              <div>
                <label className="block text-slate-300 font-bold text-sm mb-3 flex items-center space-x-2">
                  <Trophy size={16} className="text-yellow-400" />
                  <span>选择你的拥护主队 (Affiliated Team)</span>
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    id="team_btn_lakers"
                    onClick={() => setSelectedTeam('LAKERS')}
                    className={`p-4 rounded-xl border transition-all text-center flex flex-col items-center justify-center ${
                      selectedTeam === 'LAKERS'
                        ? 'bg-[#FDB927]/15 border-[#FDB927] text-white shadow-lg'
                        : 'bg-slate-800/50 border-slate-700 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    <span className="w-10 h-10 rounded-full bg-[#552583] text-[#FDB927] flex items-center justify-center font-black text-lg shadow mb-2">LAL</span>
                    <span className="font-bold text-sm text-slate-100">洛杉矶湖人</span>
                    <span className="text-[10px] text-slate-400 mt-1">紫金军团 • 老詹浓眉双塔</span>
                  </button>

                  <button
                    id="team_btn_celtics"
                    onClick={() => setSelectedTeam('CELTICS')}
                    className={`p-4 rounded-xl border transition-all text-center flex flex-col items-center justify-center ${
                      selectedTeam === 'CELTICS'
                        ? 'bg-[#007A33]/15 border-[#007A33] text-white shadow-lg'
                        : 'bg-slate-800/50 border-slate-700 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    <span className="w-10 h-10 rounded-full bg-[#007A33] text-white flex items-center justify-center font-black text-lg shadow mb-2">BOS</span>
                    <span className="font-bold text-sm text-slate-100">波士顿凯尔特人</span>
                    <span className="text-[10px] text-slate-400 mt-1">绿衫军 • 双探花豪阵</span>
                  </button>
                </div>
              </div>

              {/* Start Button */}
              <button
                id="start_game_button"
                onClick={initGame}
                disabled={loading}
                className="w-full py-4 bg-[#EF4444] hover:bg-red-600 disabled:bg-slate-800 text-white font-black rounded-xl shadow-lg transition-all flex items-center justify-center space-x-2 cursor-pointer mt-4"
              >
                {loading ? (
                  <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-white"></div>
                ) : (
                  <>
                    <span>进入比赛大厅 (START SESSION)</span>
                    <ChevronRight size={18} />
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Game Rules Note */}
          <div className="mt-8 bg-slate-900/40 rounded-xl border border-slate-800/60 p-4 text-xs text-slate-500 space-y-2">
            <div className="flex items-center space-x-1 font-bold text-slate-400">
              <HelpCircle size={14} className="text-red-400" />
              <span>AI 即游戏平台规则说明：</span>
            </div>
            <p>1. <b>核心数据决定赛果</b>：比赛过程采用严密的篮球数学模型后台计算，真实推演各项投篮、篮板、助攻和失误等高阶数据，确保数据与故事情节完全吻合。</p>
            <p>2. <b>AI文字即时解说</b>：大模型根据后台模拟出的数学快报（如老詹射中三分、浓眉火锅等），深度转换为妙趣横生的虎扑式文字直播段落，并模拟JRs热评。</p>
            <p>3. <b>操作受限原则</b>：你无法掌控随机伤病、裁判误判等不可控事件（例如：詹姆斯踩脚扭伤将属于AI自动触发的赛场真实事件），你需要像现实中一样，应对突发赛况，做出最合理的指示！</p>
          </div>
        </main>

        <footer className="text-center py-4 text-[11px] text-slate-600 border-t border-slate-900 bg-slate-950/80">
          NBA Manager AI Simulator • 2026 Sports Engineering Group
        </footer>
      </div>
    );
  }

  // Interactive Game Interface (Live Screen)
  const isLakersUser = gameState.userTeam === 'LAKERS';
  const myTeam = isLakersUser ? gameState.homeTeam : gameState.awayTeam;
  const oppTeam = isLakersUser ? gameState.awayTeam : gameState.homeTeam;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between" id="game_screen_container">
      {/* Top Main Scoreboard Header */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-50 shadow-lg" id="game_header">
        {/* Top Logo and Role banner */}
        <div className="bg-[#EF4444] text-white py-1 px-4 flex justify-between items-center text-xs">
          <div className="flex items-center space-x-2">
            <span className="font-black px-1.5 py-0.5 bg-white text-[#EF4444] rounded text-[10px]">HUPU LIVE</span>
            <span className="font-medium">黄绿大战文字直播舱</span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="opacity-80">我的角色:</span>
            <span className="bg-white/20 px-2 py-0.5 rounded font-bold">
              {gameState.userRole === 'GM' ? '总经理' : gameState.userRole === 'COACH' ? '主教练' : '热心观众'}
            </span>
            <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></span>
          </div>
        </div>

        {/* Live Score Display Panel */}
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          {/* Away Team (Celtics by default, or whoever is away) */}
          <div className="flex items-center space-x-3 w-1/3">
            <div className="w-10 h-10 rounded-full bg-[#007A33] text-white flex items-center justify-center font-black text-lg shadow-inner">
              {gameState.awayTeam.abbreviation}
            </div>
            <div>
              <div className="font-black text-sm md:text-base flex items-center space-x-1.5">
                <span>{gameState.awayTeam.name}</span>
                {gameState.possession === 'CELTICS' && (
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-ping inline-block" title="Possession"></span>
                )}
              </div>
              <div className="text-[10px] text-slate-400 flex items-center space-x-1.5">
                <span>暂停残余: {gameState.awayTeam.timeoutsLeft}</span>
                <span>•</span>
                <span>斗志: {gameState.morale.CELTICS}%</span>
              </div>
            </div>
          </div>

          {/* Central Matchup Score info */}
          <div className="text-center flex flex-col items-center justify-center w-1/3">
            <div className="text-xs bg-slate-800/80 text-slate-400 px-3 py-0.5 rounded-full font-bold mb-1 tracking-wider flex items-center space-x-1">
              <Timer size={12} className="text-red-400 animate-pulse" />
              <span>
                {gameState.currentQuarter > 4 
                  ? `加时赛 OT${gameState.currentQuarter - 4}` 
                  : `第 ${gameState.currentQuarter} 节`}
              </span>
              <span className="text-white ml-1">{formatTimeLeft(gameState.timeLeftSeconds)}</span>
            </div>
            <div className="text-2xl md:text-3xl font-black font-mono tracking-wider text-white">
              <span className="text-green-400">{gameState.awayTeam.score}</span>
              <span className="text-slate-500 mx-2">:</span>
              <span className="text-yellow-400">{gameState.homeTeam.score}</span>
            </div>
          </div>

          {/* Home Team (Lakers by default, or whoever is home) */}
          <div className="flex items-center justify-end space-x-3 w-1/3 text-right">
            <div>
              <div className="font-black text-sm md:text-base flex items-center justify-end space-x-1.5">
                {gameState.possession === 'LAKERS' && (
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-ping inline-block" title="Possession"></span>
                )}
                <span>{gameState.homeTeam.name}</span>
              </div>
              <div className="text-[10px] text-slate-400 flex items-center justify-end space-x-1.5">
                <span>斗志: {gameState.morale.LAKERS}%</span>
                <span>•</span>
                <span>暂停残余: {gameState.homeTeam.timeoutsLeft}</span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-full bg-[#552583] text-[#FDB927] flex items-center justify-center font-black text-lg shadow-inner">
              {gameState.homeTeam.abbreviation}
            </div>
          </div>
        </div>

        {/* Morale Balance Bar */}
        <div className="w-full bg-slate-800 h-1 relative overflow-hidden flex">
          <div 
            className="bg-green-500 h-full transition-all duration-500" 
            style={{ width: `${(gameState.morale.CELTICS / (gameState.morale.CELTICS + gameState.morale.LAKERS)) * 100}%` }}
          ></div>
          <div 
            className="bg-yellow-400 h-full transition-all duration-500" 
            style={{ width: `${(gameState.morale.LAKERS / (gameState.morale.CELTICS + gameState.morale.LAKERS)) * 100}%` }}
          ></div>
          <div className="absolute top-0 left-1/2 -ml-0.5 w-1 h-full bg-slate-950 z-10"></div>
        </div>
      </header>

      {/* Main Dashboard Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-hidden" id="dashboard_grid">
        {/* Column Left (Tabs Selector on Mobile, Column 8 on Desktop for Live Streams) */}
        <div className="lg:col-span-8 flex flex-col h-[calc(100vh-190px)] min-h-[480px]">
          {/* Tab buttons for sub views */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-1.5 flex mb-3 space-x-1" id="tab_bar">
            {[
              { id: 'LIVE', name: '文字直播', icon: Activity },
              { id: 'STATS', name: '数据统计', icon: BarChart3 },
              { id: 'TACTICS', name: '战术复盘', icon: Sparkles },
              { id: 'CHAT', name: 'JRs 吐槽 (弹幕)', icon: MessageSquare }
            ].map(tab => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  id={`tab_btn_${tab.id.toLowerCase()}`}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex-1 py-2 rounded-lg font-bold text-xs flex items-center justify-center space-x-1 transition-all ${
                    activeTab === tab.id 
                      ? 'bg-slate-800 text-white shadow' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon size={14} />
                  <span>{tab.name}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Content Box */}
          <div className="flex-1 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col relative">
            
            {/* 1. TEXT LIVE LOG (文字直播) */}
            {activeTab === 'LIVE' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-4" id="live_logs_container">
                {gameState.logs.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 text-sm">暂无直播信息</div>
                ) : (
                  // We reverse logs so latest or oldest is first. Usually in text live, latest is on TOP.
                  gameState.logs.map((log, index) => (
                    <div 
                      key={log.id} 
                      className={`p-3.5 rounded-xl border transition-all ${
                        log.type === 'INJURY' 
                          ? 'bg-red-950/25 border-red-500/50 text-red-100 animate-pulse'
                          : log.type === 'TIMEOUT'
                          ? 'bg-slate-800/60 border-slate-700 text-slate-200'
                          : log.type === 'EVENT'
                          ? 'bg-blue-950/20 border-blue-800/50 text-blue-100'
                          : log.type === 'SYSTEM'
                          ? 'bg-slate-900 border-dashed border-slate-800 text-slate-300 text-center py-5'
                          : 'bg-slate-800/20 border-slate-850 text-slate-100'
                      }`}
                    >
                      {/* Meta elements line */}
                      {log.type !== 'SYSTEM' && (
                        <div className="flex justify-between items-center mb-1.5 text-[10px] text-slate-400 font-mono">
                          <div className="flex items-center space-x-1.5">
                            <span className="font-bold text-[#EF4444]">第{log.quarter}节</span>
                            <span>•</span>
                            <span className="text-slate-300 font-bold">{log.timeLeft}</span>
                          </div>
                          <div className="bg-slate-800 px-2 py-0.5 rounded font-bold text-white tracking-widest">
                            {log.scoreStr}
                          </div>
                        </div>
                      )}

                      {/* Content Text */}
                      <p className={`text-xs md:text-sm leading-relaxed font-sans ${log.type === 'SYSTEM' ? 'italic' : ''}`}>
                        {log.text}
                      </p>

                      {/* Expert commentary attachments if loaded */}
                      {log.commentary && (
                        <div className="mt-2 pl-3 border-l-2 border-yellow-500/50 text-xs text-yellow-300/80 leading-normal italic bg-yellow-500/5 p-1.5 rounded">
                          📌 点评: {log.commentary}
                        </div>
                      )}
                    </div>
                  ))
                )}
                <div ref={logsEndRef} />
              </div>
            )}

            {/* 2. PLAYER STATS TABLE (数据统计) */}
            {activeTab === 'STATS' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-6" id="stats_container">
                {/* Home Team Stats */}
                <div>
                  <h3 className="text-sm font-black text-yellow-400 mb-2 flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded bg-yellow-500 inline-block"></span>
                    <span>{gameState.homeTeam.name} 球员统计</span>
                  </h3>
                  <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-900/80 text-slate-400 font-mono border-b border-slate-800 text-[10px]">
                          <th className="py-2.5 px-3">球员</th>
                          <th className="py-2.5 px-2">位置</th>
                          <th className="py-2.5 px-2 text-right">得分</th>
                          <th className="py-2.5 px-2 text-right">篮板</th>
                          <th className="py-2.5 px-2 text-right">助攻</th>
                          <th className="py-2.5 px-2 text-right">盖帽</th>
                          <th className="py-2.5 px-2 text-right">抢断</th>
                          <th className="py-2.5 px-2 text-right">投篮 (FG)</th>
                          <th className="py-2.5 px-2 text-right">三分 (3P)</th>
                          <th className="py-2.5 px-2 text-right">失误</th>
                        </tr>
                      </thead>
                      <tbody>
                        {gameState.homeTeam.roster.map(p => (
                          <tr key={p.id} className={`border-b border-slate-900 hover:bg-slate-900/50 ${p.isInjured ? 'opacity-40 line-through bg-red-950/10' : ''}`}>
                            <td className="py-2.5 px-3 font-bold flex items-center space-x-1">
                              <span>{p.name}</span>
                              {p.isInjured && <span className="text-[9px] bg-red-900 text-white px-1.5 py-0.2 rounded-full font-sans not-italic">伤退</span>}
                            </td>
                            <td className="py-2.5 px-2 text-slate-400">{p.position}</td>
                            <td className="py-2.5 px-2 font-black text-right text-yellow-400">{p.stats.points}</td>
                            <td className="py-2.5 px-2 font-bold text-right text-slate-200">{p.stats.rebounds}</td>
                            <td className="py-2.5 px-2 font-bold text-right text-slate-200">{p.stats.assists}</td>
                            <td className="py-2.5 px-2 text-right text-slate-400">{p.stats.blocks}</td>
                            <td className="py-2.5 px-2 text-right text-slate-400">{p.stats.steals}</td>
                            <td className="py-2.5 px-2 text-right text-slate-300 font-mono">{p.stats.fgm}-{p.stats.fga}</td>
                            <td className="py-2.5 px-2 text-right text-slate-300 font-mono">{p.stats.tpm}-{p.stats.tpa}</td>
                            <td className="py-2.5 px-2 text-right text-red-400 font-mono">{p.stats.turnovers}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Away Team Stats */}
                <div>
                  <h3 className="text-sm font-black text-green-400 mb-2 flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded bg-green-500 inline-block"></span>
                    <span>{gameState.awayTeam.name} 球员统计</span>
                  </h3>
                  <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-900/80 text-slate-400 font-mono border-b border-slate-800 text-[10px]">
                          <th className="py-2.5 px-3">球员</th>
                          <th className="py-2.5 px-2">位置</th>
                          <th className="py-2.5 px-2 text-right">得分</th>
                          <th className="py-2.5 px-2 text-right">篮板</th>
                          <th className="py-2.5 px-2 text-right">助攻</th>
                          <th className="py-2.5 px-2 text-right">盖帽</th>
                          <th className="py-2.5 px-2 text-right">抢断</th>
                          <th className="py-2.5 px-2 text-right">投篮 (FG)</th>
                          <th className="py-2.5 px-2 text-right">三分 (3P)</th>
                          <th className="py-2.5 px-2 text-right">失误</th>
                        </tr>
                      </thead>
                      <tbody>
                        {gameState.awayTeam.roster.map(p => (
                          <tr key={p.id} className={`border-b border-slate-900 hover:bg-slate-900/50 ${p.isInjured ? 'opacity-40 line-through bg-red-950/10' : ''}`}>
                            <td className="py-2.5 px-3 font-bold flex items-center space-x-1">
                              <span>{p.name}</span>
                              {p.isInjured && <span className="text-[9px] bg-red-900 text-white px-1.5 py-0.2 rounded-full font-sans not-italic">伤退</span>}
                            </td>
                            <td className="py-2.5 px-2 text-slate-400">{p.position}</td>
                            <td className="py-2.5 px-2 font-black text-right text-green-400">{p.stats.points}</td>
                            <td className="py-2.5 px-2 font-bold text-right text-slate-200">{p.stats.rebounds}</td>
                            <td className="py-2.5 px-2 font-bold text-right text-slate-200">{p.stats.assists}</td>
                            <td className="py-2.5 px-2 text-right text-slate-400">{p.stats.blocks}</td>
                            <td className="py-2.5 px-2 text-right text-slate-400">{p.stats.steals}</td>
                            <td className="py-2.5 px-2 text-right text-slate-300 font-mono">{p.stats.fgm}-{p.stats.fga}</td>
                            <td className="py-2.5 px-2 text-right text-slate-300 font-mono">{p.stats.tpm}-{p.stats.tpa}</td>
                            <td className="py-2.5 px-2 text-right text-red-400 font-mono">{p.stats.turnovers}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* 3. TACTICAL RETROSPECTIVE BOARD (战术复盘) */}
            {activeTab === 'TACTICS' && (
              <div className="flex-1 overflow-y-auto p-5 space-y-5" id="tactics_container">
                <div className="bg-slate-950 rounded-2xl p-5 border border-slate-800 space-y-4">
                  <div className="flex items-center space-x-2 text-sm text-yellow-400 font-bold border-b border-slate-800 pb-2">
                    <Sparkles size={16} />
                    <span>大模型本轮战术深度复盘</span>
                  </div>
                  <p className="text-xs md:text-sm leading-relaxed text-slate-300 font-sans">
                    {gameState.tacticalEvaluation || "模拟数据尚未累积，正在等待下一波模拟回合以输出战术点评。"}
                  </p>
                </div>

                {/* Team Status Summary cards */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-850">
                    <div className="text-[10px] text-slate-500 font-bold mb-1">湖人主攻策略</div>
                    <div className="font-mono text-sm font-bold text-yellow-400">
                      {gameState.strategy.LAKERS === 'DEFAULT' ? '⚖️ 均衡战术' :
                       gameState.strategy.LAKERS === 'FEED_AD' ? '🍗 浓眉低位猛攻' :
                       gameState.strategy.LAKERS === '3PT_SHOOTING' ? '🎯 三分外线投射' :
                       gameState.strategy.LAKERS === 'GRIT_AND_GRIND' ? '🧱 绞杀阵地缠防' :
                       '🚀 快攻转换轰炸'}
                    </div>
                  </div>
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-850">
                    <div className="text-[10px] text-slate-500 font-bold mb-1">凯尔特人主攻策略</div>
                    <div className="font-mono text-sm font-bold text-green-400">
                      {gameState.strategy.CELTICS === 'DEFAULT' ? '⚖️ 均衡战术' :
                       gameState.strategy.CELTICS === 'ISO_TATUM' ? '👑 塔图姆极速单打' :
                       gameState.strategy.CELTICS === 'FIVE_OUT' ? '🌌 五外极致空间' :
                       '⛓️ 全场紧逼绞肉机'}
                    </div>
                  </div>
                </div>

                {/* Simulated GM/Coach Advisory panel */}
                <div className="bg-slate-950/50 p-4 rounded-xl border border-slate-800 flex items-start space-x-2.5">
                  <AlertTriangle size={16} className="text-yellow-500 shrink-0 mt-0.5" />
                  <div className="text-[11px] text-slate-400 space-y-1">
                    <span className="font-bold text-slate-200 block">助理教练临场贴纸：</span>
                    <span>1. 点击下方按钮，可以让你的角色实时下达不同的对决策略。</span>
                    <span>2. 如果处于不利局势，建议随时叫暂停，叫暂停会小幅回复球队斗志。</span>
                    <span>3. 伤病和突发吹罚由模拟舱引擎随机推演，主导比赛的变数！</span>
                  </div>
                </div>
              </div>
            )}

            {/* 4. JRs LIVE FORUM (JRs 吐槽弹幕) */}
            {activeTab === 'CHAT' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-3 flex flex-col justify-between" id="chat_container">
                <div className="flex-1 space-y-2.5 overflow-y-auto max-h-[380px] pr-2">
                  {gameState.liveChat.map(msg => (
                    <div key={msg.id} className="bg-slate-950 p-3 rounded-xl border border-slate-850 flex justify-between items-start space-x-3 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <span 
                            className="w-2.5 h-2.5 rounded-full inline-block" 
                            style={{ backgroundColor: msg.avatarColor }}
                          ></span>
                          <span className="font-bold text-slate-300">{msg.username}</span>
                          <span className="text-[10px] text-slate-500">{msg.timeStr}</span>
                        </div>
                        <p className="text-slate-200 leading-normal">{msg.text}</p>
                      </div>

                      {/* Upvote score */}
                      <button 
                        onClick={() => handleVoteComment(msg.id)}
                        className="flex items-center space-x-1.5 px-2 py-1 bg-slate-900 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-red-400 transition-all font-bold text-[10px]"
                      >
                        <ThumbsUp size={10} />
                        <span>{msg.votes}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Column Right (Control Panel & Game Operations) */}
        <div className="lg:col-span-4 flex flex-col justify-between space-y-4">
          
          {/* Active Operations Box */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4 flex-1 flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center border-b border-slate-800 pb-2 mb-3">
                <h2 className="text-sm font-black flex items-center space-x-1.5">
                  <Activity size={16} className="text-red-400" />
                  <span>战棋控制中心 (Operations)</span>
                </h2>
                <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded-full font-mono text-slate-400">
                  {loading ? '正在运算...' : '等待操作'}
                </span>
              </div>

              {/* Step drive button */}
              <div className="space-y-3">
                <button
                  id="tick_game_button"
                  onClick={handleTick}
                  disabled={gameState.isGameOver || loading}
                  className="w-full py-4 bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-600 hover:to-orange-600 disabled:from-slate-800 disabled:to-slate-800 text-white font-black rounded-xl shadow-lg hover:shadow-red-500/10 transition-all flex flex-col items-center justify-center cursor-pointer"
                >
                  <div className="flex items-center space-x-1.5 text-base">
                    <Play size={18} fill="currentColor" />
                    <span>模拟比赛1分钟</span>
                  </div>
                  <span className="text-[10px] font-normal opacity-80 mt-0.5">(Math Engine Simulation Tick)</span>
                </button>

                {/* Timeouts manual triggers */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    id="timeout_btn_lakers"
                    onClick={() => handleTimeout('LAKERS')}
                    disabled={gameState.homeTeam.timeoutsLeft <= 0 || loading}
                    className="py-2.5 bg-slate-950 hover:bg-slate-800 border border-slate-800 disabled:opacity-40 rounded-xl text-xs font-bold text-yellow-400 transition-all"
                  >
                    湖人叫暂停 ({gameState.homeTeam.timeoutsLeft})
                  </button>
                  <button
                    id="timeout_btn_celtics"
                    onClick={() => handleTimeout('CELTICS')}
                    disabled={gameState.awayTeam.timeoutsLeft <= 0 || loading}
                    className="py-2.5 bg-slate-950 hover:bg-slate-800 border border-slate-800 disabled:opacity-40 rounded-xl text-xs font-bold text-green-400 transition-all"
                  >
                    凯尔特人叫暂停 ({gameState.awayTeam.timeoutsLeft})
                  </button>
                </div>
              </div>

              {/* Quick Tactile Actions */}
              <div className="mt-5 space-y-2.5">
                <div className="text-[11px] text-slate-400 font-bold flex items-center space-x-1">
                  <Sparkles size={12} className="text-yellow-400" />
                  <span>角色快速指令面板：</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                  {getQuickActions().map((qa, index) => (
                    <button
                      key={index}
                      id={`quick_action_${index}`}
                      onClick={() => handleAction(qa.action)}
                      disabled={loading || gameState.isGameOver}
                      className="text-left px-3 py-2 bg-slate-950 hover:bg-slate-800 border border-slate-850 rounded-xl transition-all disabled:opacity-50 text-[11px] leading-tight space-y-0.5 text-slate-300"
                    >
                      <div className="font-bold text-slate-100 flex items-center space-x-1">
                        <span className="w-1.5 h-1.5 bg-[#EF4444] rounded-full inline-block"></span>
                        <span>{qa.label}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Restart Session utility */}
            <div className="pt-4 border-t border-slate-800 mt-4">
              <button
                id="reset_game_button"
                onClick={() => setGameState(null)}
                className="w-full py-2 bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-850 text-xs font-bold rounded-xl transition-all flex items-center justify-center space-x-1.5 cursor-pointer"
              >
                <RotateCcw size={12} />
                <span>重建新比赛舱 (LOBBY)</span>
              </button>
            </div>
          </div>

          {/* Dialog Input & Action Box */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="text-xs text-slate-400 leading-normal flex items-start space-x-1.5">
              <span className="text-[#EF4444]">💡</span>
              <span>在下方文本框中输入任意自定义战术部署或观众吼叫，大模型将直接接入比赛战局：</span>
            </div>

            <div className="flex items-center space-x-2">
              <input
                type="text"
                id="custom_action_input"
                placeholder={
                  selectedRole === 'COACH' ? '如：“主攻戴维斯内线，对塔图姆进行双人包夹防守！”' :
                  selectedRole === 'GM' ? '如：“在场边大声鼓舞拉塞尔，承诺休赛期绝对续约他！”' :
                  '如：“这球犯规没吹！裁判在梦游吗！JRs刷起来！”'
                }
                value={actionText}
                onChange={(e) => setActionText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAction()}
                disabled={gameState.isGameOver || loading}
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-red-500 disabled:opacity-50"
              />
              <button
                id="submit_action_button"
                onClick={() => handleAction()}
                disabled={!actionText.trim() || loading || gameState.isGameOver}
                className="p-2.5 bg-[#EF4444] hover:bg-red-600 disabled:bg-slate-800 text-white rounded-xl transition-all shadow cursor-pointer flex items-center justify-center shrink-0"
              >
                <Send size={14} />
              </button>
            </div>
          </div>

        </div>
      </main>

      {/* Warning/System Banner inside panel */}
      {systemMessage && (
        <div className="max-w-7xl mx-auto w-full px-4 mb-2" id="system_message_banner">
          <div className="bg-red-950/40 border border-red-500/40 text-red-200 text-xs px-4 py-2.5 rounded-xl flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <AlertTriangle size={14} className="text-red-400 shrink-0" />
              <span>{systemMessage}</span>
            </div>
            <button onClick={() => setSystemMessage(null)} className="font-bold opacity-75 hover:opacity-100 pl-3">✕</button>
          </div>
        </div>
      )}

      {/* Footer credits */}
      <footer className="bg-slate-900 border-t border-slate-800 py-3 text-center text-[10px] text-slate-500" id="game_footer">
        NBA Simulator Applet Powered by Antigravity AI Engine
      </footer>
    </div>
  );
}
