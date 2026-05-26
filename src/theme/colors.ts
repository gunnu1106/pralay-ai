export const Colors = {
  bg: '#020817',
  bgCard: '#0F172A',
  bgCard2: '#111827',
  border: 'rgba(255,255,255,0.08)',
  borderGlow: 'rgba(249,115,22,0.35)',
  text: '#F8FAFC',
  textSub: '#94A3B8',
  textMuted: '#475569',

  orange: '#F97316',
  red: '#EF4444',
  blue: '#3B82F6',
  purple: '#A78BFA',
  cyan: '#06B6D4',
  green: '#22C55E',
  yellow: '#EAB308',
  violet: '#8B5CF6',

  gradOrange: ['#F97316', '#EA580C'] as const,
  gradRed: ['#EF4444', '#B91C1C'] as const,
  gradBlue: ['#3B82F6', '#1D4ED8'] as const,
  gradPurple: ['#A78BFA', '#7C3AED'] as const,
  gradCyan: ['#06B6D4', '#0E7490'] as const,
  gradGreen: ['#22C55E', '#15803D'] as const,

  riskCritical: { bg: 'rgba(239,68,68,0.15)', border: 'rgba(239,68,68,0.4)', text: '#FCA5A5', color: '#EF4444' },
  riskHigh:     { bg: 'rgba(249,115,22,0.15)', border: 'rgba(249,115,22,0.4)', text: '#FDBA74', color: '#F97316' },
  riskMedium:   { bg: 'rgba(234,179,8,0.15)', border: 'rgba(234,179,8,0.4)', text: '#FDE047', color: '#EAB308' },
  riskLow:      { bg: 'rgba(34,197,94,0.15)', border: 'rgba(34,197,94,0.4)', text: '#86EFAC', color: '#22C55E' },
  riskSafe:     { bg: 'rgba(16,185,129,0.15)', border: 'rgba(16,185,129,0.4)', text: '#6EE7B7', color: '#10B981' },

  disasterEarthquake: { icon: '🌍', color: '#F97316', grad: ['#F97316', '#EA580C'] as const },
  disasterLandslide:  { icon: '⛰️', color: '#A78BFA', grad: ['#A78BFA', '#7C3AED'] as const },
  disasterFlood:      { icon: '🌊', color: '#3B82F6', grad: ['#3B82F6', '#1D4ED8'] as const },
  disasterCyclone:    { icon: '🌀', color: '#8B5CF6', grad: ['#8B5CF6', '#6D28D9'] as const },
  disasterTsunami:    { icon: '🌐', color: '#06B6D4', grad: ['#06B6D4', '#0E7490'] as const },
  disasterVolcano:    { icon: '🌋', color: '#EF4444', grad: ['#EF4444', '#B91C1C'] as const },
};

export type RiskLevel = 'critical' | 'high' | 'medium' | 'low' | 'safe';
export type DisasterType = 'earthquake' | 'landslide' | 'flood' | 'cyclone' | 'tsunami' | 'volcano';

export const getRisk = (level: RiskLevel) => Colors[`risk${level.charAt(0).toUpperCase() + level.slice(1)}` as keyof typeof Colors] as { bg: string; border: string; text: string; color: string };
export const getDisaster = (type: DisasterType) => Colors[`disaster${type.charAt(0).toUpperCase() + type.slice(1)}` as keyof typeof Colors] as { icon: string; color: string; grad: readonly [string, string] };
