export const ROLE_LABELS: Record<string, string> = {
  family: '家属',
  neighbor: '邻里',
  doctor: '社区医生',
  property: '物业',
};

export const ROLE_COLORS: Record<string, string> = {
  family: '#f5222d',
  neighbor: '#fa8c16',
  doctor: '#1890ff',
  property: '#52c41a',
};

export const CALL_STATUS_LABELS: Record<string, string> = {
  ringing: '振铃中',
  connected: '已接通',
  no_answer: '未接听',
  busy: '占线',
  failed: '呼叫失败',
};

export const CALL_STATUS_COLORS: Record<string, string> = {
  ringing: '#faad14',
  connected: '#52c41a',
  no_answer: '#ff4d4f',
  busy: '#fa8c16',
  failed: '#cf1322',
};

export const EVENT_STATUS_LABELS: Record<string, string> = {
  active: '进行中',
  resolved: '已处置',
};

export const EVENT_STATUS_COLORS: Record<string, string> = {
  active: '#f5222d',
  resolved: '#52c41a',
};
