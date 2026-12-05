import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { formatMoney } from '@/src/lib/money';
import { useAppTheme } from '@/src/theme';

interface SummaryCardProps {
  totalSpentMinor: number;
  overallBudgetMinor: number | null;
  currency?: string;
}

export function SummaryCard({
  totalSpentMinor,
  overallBudgetMinor,
  currency = 'INR',
}: SummaryCardProps) {
  const { colors } = useAppTheme();

  const percentage =
    overallBudgetMinor && overallBudgetMinor > 0
      ? Math.min(Math.round((totalSpentMinor / overallBudgetMinor) * 100), 100)
      : null;

  let progressColor = colors.success;
  if (percentage !== null) {
    if (percentage >= 100) {
      progressColor = colors.danger;
    } else if (percentage >= 80) {
      progressColor = colors.warning;
    }
  }

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>Total Spent This Month</Text>
      <Text style={[styles.totalAmount, { color: colors.text }]}>
        {formatMoney(totalSpentMinor, currency)}
      </Text>

      {overallBudgetMinor !== null ? (
        <View style={styles.budgetSection}>
          <View style={styles.budgetLabels}>
            <Text style={[styles.budgetDetail, { color: colors.textSecondary }]}>
              Budget: {formatMoney(overallBudgetMinor, currency)}
            </Text>
            <Text
              style={[
                styles.percentageText,
                { color: progressColor },
              ]}
            >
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
