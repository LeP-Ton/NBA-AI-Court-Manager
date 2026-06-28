export interface PlayerStats {
  points: number;
  rebounds: number;
  assists: number;
  blocks: number;
  steals: number;
  turnovers: number;
  fouls: number;
  fga: number;
  fgm: number;
  tpa: number;
  tpm: number;
}

export interface Player {
  id: string;
  name: string;
  number: string;
  position: 'PG' | 'SG' | 'SF' | 'PF' | 'C';
  rating: number; // 0-100
  stats: PlayerStats;
  isInjured: boolean;
  injuryDuration?: number; // game minutes
}

export interface Team {
  id: 'LAKERS' | 'CELTICS';
  name: string;
  abbreviation: string;
  primaryColor: string;
  secondaryColor: string;
  score: number;
  timeoutsLeft: number;
  roster: Player[];
}

export interface PlayLog {
  id: string;
  quarter: number;
  timeLeft: string;
  scoreStr: string;
  text: string; // Hupu-style live text
  commentary: string; // Expert tactical evaluation
  type: 'SCORE' | 'MISS' | 'TURNOVER' | 'FOUL' | 'TIMEOUT' | 'INJURY' | 'SYSTEM' | 'EVENT';
  teamId?: 'LAKERS' | 'CELTICS';
  playerName?: string;
}

export interface ChatMessage {
  id: string;
  username: string;
  avatarColor: string;
  text: string;
  timeStr: string;
  votes: number;
}

export interface GameState {
  id: string;
  userRole: 'GM' | 'COACH' | 'SPECTATOR';
  userTeam: 'LAKERS' | 'CELTICS';
  currentQuarter: number;
  timeLeftSeconds: number; // starts at 720 (12 mins) per quarter
  homeTeam: Team;
  awayTeam: Team;
  possession: 'LAKERS' | 'CELTICS';
  logs: PlayLog[];
  isGameOver: boolean;
  isPaused: boolean; // Timeout state
  strategy: {
    LAKERS: string; // tactical emphasis
    CELTICS: string;
  };
  morale: {
    LAKERS: number;
    CELTICS: number;
  };
  liveChat: ChatMessage[];
  tacticalEvaluation: string;
}
