import React, { useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, router } from 'expo-router';
import { useUIStore } from '@/src/store/ui';
import {
  useCategoryTotals,
  useLast6MonthTotals,
  useTopExpenses,
} from '@/src/features/expenses/hooks';
import { MonthSwitcher } from '@/src/features/expenses/components/MonthSwitcher';
import { useInsights } from '@/src/features/insights/hook';
import { InsightCards } from '@/src/features/insights/components/InsightCards';
import { ExpenseItem } from '@/src/features/expenses/components/ExpenseItem';
import { formatMoney, fromMinorUnits } from '@/src/lib/money';
import { useAppTheme } from '@/src/theme';
import { PieChart, BarChart } from 'react-native-gifted-charts';

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function InsightsScreen() {
  const { colors } = useAppTheme();
  const { selectedMonth } = useUIStore();

  const { totals: categoryTotals, loading: loadingCat, refetch: refetchCat } = useCategoryTotals(selectedMonth);
  const { data: monthTotals, loading: loadingMonths, refetch: refetchMonths } = useLast6MonthTotals();
  const { topList, loading: loadingTop, refetch: refetchTop } = useTopExpenses(selectedMonth, 5);

  const { data: insights, loading: loadingInsights, refetch: refetchInsights } = useInsights(selectedMonth);

  const refreshing = loadingCat || loadingMonths || loadingTop || loadingInsights;

  useFocusEffect(
    useCallback(() => {
      refetchCat();
      refetchMonths();
      refetchTop();
      refetchInsights();
    }, [refetchCat, refetchMonths, refetchTop, refetchInsights])
  );

  // Prepare Pie chart data
  const pieData = categoryTotals
    .filter((c) => c.totalMinor > 0)
    .map((c) => ({
      value: fromMinorUnits(c.totalMinor),
      color: c.color,
      text: `${c.name}`,
    }));

  const totalSpendMinor = categoryTotals.reduce((acc, c) => acc + c.totalMinor, 0);

  // Prepare Bar chart data (Last 6 months)
  const barData = monthTotals.map((m) => {
    const [, monthNum] = m.month.split('-');
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const label = monthNames[parseInt(monthNum, 10) - 1];

    return {
      value: fromMinorUnits(m.totalMinor),
      label,
      frontColor: m.month === selectedMonth ? colors.primary : colors.primaryLight,
    };
  });

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Spending Insights</Text>
      </View>

      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              refetchCat();
              refetchMonths();
              refetchTop();
              refetchInsights();
            }}
          />
        }
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        <MonthSwitcher />

        {insights ? <InsightCards data={insights} /> : null}

        {/* Section 1: Category Breakdown */}
        <View style={[styles.chartCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>Category Breakdown</Text>
          <Text style={[styles.chartSubtitle, { color: colors.textSecondary }]}>
            Total: {formatMoney(totalSpendMinor)}
          </Text>

          {pieData.length > 0 ? (
            <View style={styles.pieContainer}>
              <PieChart
                data={pieData}
                donut
                radius={SCREEN_WIDTH * 0.28}
                innerRadius={SCREEN_WIDTH * 0.18}
                innerCircleColor={colors.surface}
                centerLabelComponent={() => (
                  <View style={{ alignItems: 'center' }}>
                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>SPENT</Text>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                      {formatMoney(totalSpendMinor)}
                    </Text>
                  </View>
                )}
              />

              {/* Legend */}
              <View style={styles.legendContainer}>
                {categoryTotals
                  .filter((c) => c.totalMinor > 0)
                  .map((item) => (
                    <View key={item.categoryId} style={styles.legendItem}>
                      <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                      <Text style={[styles.legendText, { color: colors.text }]} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={[styles.legendAmount, { color: colors.textSecondary }]}>
                        {formatMoney(item.totalMinor)}
                      </Text>
                    </View>
                  ))}
              </View>
            </View>
          ) : (
            <View style={styles.noData}>
              <Text style={{ color: colors.textSecondary }}>No expense records this month.</Text>
            </View>
          )}
        </View>

        {/* Section 2: 6 Months Trend */}
        <View style={[styles.chartCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>6-Month Trend</Text>
          <Text style={[styles.chartSubtitle, { color: colors.textSecondary }]}>
            Monthly expense comparison
          </Text>

          {barData.length > 0 ? (
            <View style={{ alignItems: 'center', marginTop: 16 }}>
              <BarChart
                data={barData}
                barWidth={26}
                spacing={18}
                roundedTop
                hideRules
                xAxisThickness={1}
                yAxisThickness={0}
                yAxisTextStyle={{ color: colors.textSecondary, fontSize: 10 }}
                xAxisLabelTextStyle={{ color: colors.textSecondary, fontSize: 11 }}
                noOfSections={4}
              />
            </View>
          ) : null}
        </View>

        {/* Section 3: Top 5 Expenses */}
        <View style={styles.topSection}>
          <Text style={[styles.chartTitle, { color: colors.text, marginHorizontal: 20, marginBottom: 8 }]}>
            Largest Expenses
          </Text>
          {topList.length > 0 ? (
            topList.map((item) => (
              <ExpenseItem
                key={item.id}
                expense={item}
                onPress={() => router.push(`/expense/${item.id}`)}
              />
            ))
          ) : (
            <Text style={{ marginHorizontal: 20, color: colors.textSecondary }}>
              No expenses for this month.
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
  },
  chartCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 18,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 3,
  },
  chartTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  chartSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  pieContainer: {
    alignItems: 'center',
    marginTop: 16,
  },
  legendContainer: {
    width: '100%',
    marginTop: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E2E8F0',
    paddingTop: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  legendText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  legendAmount: {
    fontSize: 13,
    fontWeight: '600',
  },
  noData: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  topSection: {
    marginTop: 8,
  },
});
