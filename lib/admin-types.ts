export interface AdminStory {
  id: string;
  title: string | null;
  message: string;
  emotion: string;
  custom_emotion: string | null;
  city: string | null;
  province: string | null;
  latitude: number | null;
  longitude: number | null;
  status: string;
  created_at: string;
  approved_at: string | null;
  author_username: string | null;
}

export interface AdminReportStory {
  id: string;
  title: string | null;
  message: string;
  emotion: string;
  custom_emotion: string | null;
  status: string;
}

export interface AdminReport {
  id: string;
  story_id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
  resolved_at: string | null;
  story: AdminReportStory | null;
}

export interface AdminLog {
  id: string;
  story_id: string | null;
  action: string;
  notes: string | null;
  created_at: string;
  moderator_username: string | null;
  story_title: string | null;
  story_snippet: string | null;
}

export interface AdminStats {
  pending: number;
  openReports: number;
  published: number;
  actionsLogged: number;
  storiesLast24h: number;
  storiesLast7d: number;
  totalUsers: number;
  topEmotion: string | null;
}

export interface AdminData {
  pending: AdminStory[];
  reports: AdminReport[];
  published: AdminStory[];
  logs: AdminLog[];
  stats: AdminStats;
}
