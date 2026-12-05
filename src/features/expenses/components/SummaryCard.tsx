import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { formatMoney } from '@/src/lib/money';
import { useAppTheme } from '@/src/theme';

interface SummaryCardProps {
  spentMinor: number;
  incomeMinor: number;
  balanceMinor: number;
  savingsRate: number;
  overallBudgetMinor: number | null;
  currency?: string;
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.stat}>
      <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );
}

export function SummaryCard({
  spentMinor,
  incomeMinor,
  balanceMinor,
  savingsRate,
  overallBudgetMinor,
  currency = 'INR',
}: SummaryCardProps) {
  const { colors } = useAppTheme();

  const percentage =
    overallBudgetMinor && overallBudgetMinor > 0
      ? Math.min(Math.round((spentMinor / overallBudgetMinor) * 100), 100)
      : null;

  let progressColor = colors.success;
  if (percentage !== null) {
    if (percentage >= 100) {
      progressColor = colors.danger;
    } else if (percentage >= 80) {
      progressColor = colors.warning;
    }
  }

  const balanceColor = balanceMinor >= 0 ? colors.success : colors.danger;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>Balance This Month</Text>
      <Text style={[styles.totalAmount, { color: balanceColor }]}>
        {formatMoney(balanceMinor, currency)}
      </Text>

      <View style={styles.statsRow}>
        <Stat label="Income" value={formatMoney(incomeMinor, currency)} color={colors.success} />
        <Stat label="Spent" value={formatMoney(spentMinor, currency)} color={colors.danger} />
        <Stat label="Saved" value={`${savingsRate}%`} color={colors.text} />
      </View>

      {overallBudgetMinor !== null ? (
        <View style={styles.budgetSection}>
          <View style={styles.budgetLabels}>
            <Text style={[styles.budgetDetail, { color: colors.textSecondary }]}>
              Budget: {formatMoney(overallBudgetMinor, currency)}
            </Text>
            <Text style={[styles.percentageText, { color: progressColor }]}>
              {percentage}%
            </Text>
          </View>

          <View style={[styles.progressBarTrack, { backgroundColor: colors.surfaceSubtle }]}>
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${percentage ?? 0}%`,
                  backgroundColor: progressColor,
                },
              ]}
            />
          </View>
        </View>
      ) : (
        <Text style={[styles.noBudgetNotice, { color: colors.textMuted }]}>
          No overall budget set for this month
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  totalAmount: {
    fontSize: 32,
    fontWeight: '800',
    marginVertical: 6,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 10,
  },
  stat: {
    flex: 1,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  statValue: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  budgetSection: {
    marginTop: 8,
  },
  budgetLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  budgetDetail: {
    fontSize: 13,
    fontWeight: '500',
  },
  percentageText: {
    fontSize: 13,
    fontWeight: '700',
  },
  progressBarTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  noBudgetNotice: {
    marginTop: 6,
    fontSize: 12,
  },
});
