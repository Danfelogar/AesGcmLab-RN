/**
 * CryptoCard — Visual container for each crypto step
 *
 * Shows a labeled section with:
 *  - Step badge (color-coded by role)
 *  - Label + optional tag
 *  - Content (plain text, hex value, or status)
 */

import { FC } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ViewStyle,
  TouchableOpacity,
  Clipboard,
} from 'react-native';
import { Colors, Spacing, Radius, FontFamily } from '../theme';

// ─── Types ────────────────────────────────────────────────────────────────────

interface CryptoCardProps {
  /** Short label shown at the top (e.g. "Original Message") */
  label: string;
  /** Main content string */
  value: string;
  /** Visual accent color for this step */
  accentColor?: string;
  /** Optional badge text (e.g. "AES-256-GCM") */
  badge?: string;
  /** When true renders value in monospace hex style */
  isHex?: boolean;
  /** Optional status icon/text appended after label */
  status?: 'ok' | 'warn' | 'error';
  /** Additional container style */
  style?: ViewStyle;
  /** Whether to show a copy-to-clipboard button */
  copyable?: boolean;
}

// ─── Component ───────────────────────────────────────────────────────────────

const StatusSymbol: Record<string, { symbol: string; color: string }> = {
  ok: { symbol: '✓', color: Colors.success },
  warn: { symbol: '⚠', color: Colors.warning },
  error: { symbol: '✗', color: Colors.danger },
};

export const CryptoCard: FC<CryptoCardProps> = ({
  label,
  value,
  accentColor = Colors.primary,
  badge,
  isHex = false,
  status,
  style,
  copyable = false,
}) => {
  const handleCopy = () => {
    Clipboard.setString(value);
  };

  const isEmpty = !value || value === '';
  const statusInfo = status ? StatusSymbol[status] : null;

  return (
    <View style={[styles.card, { borderLeftColor: accentColor }, style]}>
      {/* Header row */}
      <View style={styles.header}>
        <View style={styles.labelRow}>
          {/* Accent dot */}
          <View style={[styles.dot, { backgroundColor: accentColor }]} />
          <Text style={styles.label}>{label}</Text>
          {statusInfo && (
            <Text style={[styles.statusSymbol, { color: statusInfo.color }]}>
              {' '}
              {statusInfo.symbol}
            </Text>
          )}
        </View>

        <View style={styles.headerRight}>
          {badge && (
            <View style={[styles.badge, { borderColor: accentColor + '55' }]}>
              <Text style={[styles.badgeText, { color: accentColor }]}>
                {badge}
              </Text>
            </View>
          )}
          {copyable && !isEmpty && (
            <TouchableOpacity
              onPress={handleCopy}
              style={styles.copyBtn}
              activeOpacity={0.7}
            >
              <Text style={styles.copyBtnText}>Copy</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Value */}
      <View style={[styles.valueContainer, isEmpty && styles.valueEmpty]}>
        {isEmpty ? (
          <Text style={styles.placeholder}>—</Text>
        ) : (
          <Text
            style={[styles.value, isHex && styles.valueHex]}
            selectable
            numberOfLines={isHex ? 3 : 6}
            ellipsizeMode="middle"
          >
            {value}
          </Text>
        )}
      </View>
    </View>
  );
};

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bgCard,
    borderRadius: Radius.md,
    borderLeftWidth: 3,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginVertical: Spacing.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: Spacing.xs,
  },
  label: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  statusSymbol: {
    fontSize: 12,
    fontWeight: '700',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  badge: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  copyBtn: {
    backgroundColor: Colors.bgHighlight,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  copyBtnText: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '600',
  },
  valueContainer: {
    backgroundColor: Colors.bgInput,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    minHeight: 36,
    justifyContent: 'center',
  },
  valueEmpty: {
    opacity: 0.4,
  },
  placeholder: {
    color: Colors.textMuted,
    fontFamily: FontFamily.mono,
    fontSize: 14,
  },
  value: {
    color: Colors.textPrimary,
    fontSize: 14,
    lineHeight: 20,
  },
  valueHex: {
    fontFamily: FontFamily.mono,
    color: Colors.textCode,
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 0.3,
  },
});
