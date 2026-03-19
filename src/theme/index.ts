/**
 * AesGcmLab — Design Tokens
 * Dark terminal / cybersecurity aesthetic
 */

export const Colors = {
  // Background
  bg: '#0a0e1a',
  bgCard: '#111827',
  bgInput: '#0d1424',
  bgHighlight: '#1a2540',

  // Brand
  primary: '#00d4ff', // electric cyan — "encryption active"
  primaryDim: '#0099bb',
  secondary: '#7c3aed', // deep violet — crypto/key

  // Status
  success: '#10d97e', // verified / decrypted
  warning: '#f59e0b', // fallback engine
  danger: '#ef4444', // auth tag failed

  // Text
  textPrimary: '#e2e8f0',
  textSecondary: '#64748b',
  textMuted: '#334155',
  textCode: '#86efac', // monospace / hex values

  // Borders
  border: '#1e293b',
  borderActive: '#00d4ff33',

  // Steps
  stepEncrypt: '#00d4ff',
  stepDecrypt: '#10d97e',
  stepKey: '#7c3aed',
} as const;

export const FontFamily = {
  mono: 'monospace' as const,
  sans: undefined, // system default
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radius = {
  sm: 6,
  md: 10,
  lg: 16,
  full: 9999,
} as const;
