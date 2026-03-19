import { View, Text, StyleSheet } from 'react-native';
import { Colors, Spacing } from '../theme';
import { FC } from 'react';

interface StepDividerProps {
  label: string;
  color?: string;
}

export const StepDivider: FC<StepDividerProps> = ({
  label,
  color = Colors.primary,
}) => (
  <View style={styles.container}>
    <View style={[styles.line, { backgroundColor: color + '44' }]} />
    <View
      style={[
        styles.pill,
        { borderColor: color + '55', backgroundColor: color + '11' },
      ]}
    >
      <Text style={[styles.text, { color }]}>{label}</Text>
    </View>
    <View style={[styles.line, { backgroundColor: color + '44' }]} />
  </View>
);

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
  line: {
    flex: 1,
    height: 1,
  },
  pill: {
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    marginHorizontal: Spacing.sm,
  },
  text: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
});
