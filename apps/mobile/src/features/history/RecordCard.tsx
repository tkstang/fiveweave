import { StyleSheet, View } from 'react-native';

import { Text } from '../../components/Text.tsx';
import { testId } from '../../test/test-ids.ts';
import { nativeTypography, nativeRadius } from '../../theme/native-tokens.ts';
import { useTheme } from '../../theme/use-theme.ts';
import type { RecordSummary } from './types.ts';

export interface RecordCardProps {
  record?: RecordSummary;
  isLoading?: boolean;
}

export function RecordCard({ isLoading = false, record }: RecordCardProps) {
  const { colors } = useTheme();
  const wins = record?.wins ?? 0;
  const losses = record?.losses ?? 0;
  const total = record?.total ?? 0;

  return (
    <View
      style={[styles.section, { backgroundColor: colors.feltDark }]}
      testID={testId('history', 'record')}
    >
      <Text
        accessibilityRole="header"
        style={[styles.sectionTitle, { color: colors.feltMuted }]}
      >
        Your online record
      </Text>
      {isLoading ? (
        <Text
          style={[styles.empty, { color: colors.feltMuted }]}
          testID={testId('history', 'record', 'loading')}
        >
          Loading...
        </Text>
      ) : (
        <View style={styles.recordRow}>
          <Stat label="Wins" value={wins} />
          <Stat label="Losses" value={losses} />
          <Stat label="Games" value={total} />
        </View>
      )}
    </View>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  const { colors } = useTheme();

  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={styles.stat}
    >
      <Text style={[styles.statValue, { color: colors.textOnDark }]}>
        {value}
      </Text>
      <Text style={[styles.statLabel, { color: colors.feltMuted }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    fontSize: 15,
    lineHeight: 21,
  },
  recordRow: {
    alignItems: 'center',
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    rowGap: 12,
  },
  section: {
    borderRadius: nativeRadius.xl,
    padding: 16,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  sectionTitle: {
    ...nativeTypography.eyebrow,
    letterSpacing: 1,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  stat: {
    alignItems: 'center',
    display: 'flex',
    flexGrow: 1,
    minWidth: 84,
    maxWidth: '100%',
    flexDirection: 'column',
    gap: 4,
  },
  statLabel: {
    ...nativeTypography.badgeLarge,
  },
  statValue: {
    ...nativeTypography.title,
    fontSize: 34,
    lineHeight: 40,
  },
});
