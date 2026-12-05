import React, { useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useUIStore } from '@/src/store/ui';
import { useExpensesForMonth, useMonthSummary } from '@/src/features/expenses/hooks';
import { getOverallBudget } from '@/src/features/budgets/queries';
import { MonthSwitcher } from '@/src/features/expenses/components/MonthSwitcher';
import { SummaryCard } from '@/src/features/expenses/components/SummaryCard';
import { ExpenseItem } from '@/src/features/expenses/components/ExpenseItem';
import { useAppTheme } from '@/src/theme';
import { formatMoney } from '@/src/lib/money';
import { isToday } from '@/src/lib/dates';
import { format, parseISO } from 'date-fns';

export default function HomeScreen() {
  const { colors } = useAppTheme();
  const { selectedMonth } = useUIStore();
  const { expenses, loading, refetch: refetchExpenses } = useExpensesForMonth(selectedMonth);
  const { summary, refetch: refetchTotal } = useMonthSummary(selectedMonth);
  const [overallBudget, setOverallBudget] = React.useState<number | null>(null);

  const fetchBudget = useCallback(async () => {
    try {
      const b = await getOverallBudget(selectedMonth);
      setOverallBudget(b ? b.amountMinor : null);
    } catch {
      setOverallBudget(null);
    }
  }, [selectedMonth]);

  useFocusEffect(
    useCallback(() => {
      refetchExpenses();
      refetchTotal();
      fetchBudget();
    }, [refetchExpenses, refetchTotal, fetchBudget])
  );

  // Group expenses by local_date (YYYY-MM-DD)
  const groupedExpenses = useMemo(() => {
    const groups: { [key: string]: { date: string; items: typeof expenses; subtotal: number } } = {};

    for (const exp of expenses) {
      if (!groups[exp.localDate]) {
        groups[exp.localDate] = {
          date: exp.localDate,
          items: [],
          subtotal: 0,
        };
      }
      groups[exp.localDate].items.push(exp);
      if (exp.category?.type === 'expense') {
        groups[exp.localDate].subtotal += exp.amountMinor;
      }
    }

    return Object.values(groups).sort((a, b) => b.date.localeCompare(a.date));
  }, [expenses]);

  const formatDateHeader = (dateStr: string) => {
    if (isToday(dateStr)) return 'Today';
    try {
      const [y, m, d] = dateStr.split('-').map(Number);
      return format(new Date(y, m - 1, d), 'EEE, dd MMM');
    } catch {
      return dateStr;
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top Header */}
      <View style={styles.topHeader}>
        <View>
          <Text style={[styles.greetingTitle, { color: colors.text }]}>Dashboard</Text>
          <Text style={[styles.greetingSub, { color: colors.textSecondary }]}>
            Track your spend offline
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
          onPress={() => router.push('/expense/new')}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => {
              refetchExpenses();
              refetchTotal();
              fetchBudget();
            }}
          />
        }
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        <MonthSwitcher />

        <SummaryCard
          spentMinor={summary.expenseMinor}
          incomeMinor={summary.incomeMinor}
          balanceMinor={summary.balanceMinor}
          savingsRate={summary.savingsRate}
          overallBudgetMinor={overallBudget}
        />

        {/* Section title */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Transactions</Text>
          <Text style={[styles.countBadge, { color: colors.textSecondary }]}>
            {expenses.length} records
          </Text>
        </View>

        {groupedExpenses.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="receipt-outline" size={48} color={colors.textSecondary} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No transactions yet</Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              Tap the + button to record your first expense.
            </Text>
          </View>
        ) : (
          groupedExpenses.map((group) => (
            <View key={group.date} style={styles.groupContainer}>
              <View style={styles.groupHeader}>
                <Text style={[styles.groupDate, { color: colors.textSecondary }]}>
                  {formatDateHeader(group.date)}
                </Text>
                <Text style={[styles.groupTotal, { color: colors.textSecondary }]}>
                  {formatMoney(group.subtotal)}
                </Text>
              </View>
              {group.items.map((item) => (
                <ExpenseItem
                  key={item.id}
                  expense={item}
                  onPress={() => router.push(`/expense/${item.id}`)}
                />
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  greetingTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  greetingSub: {
    fontSize: 13,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 8,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  countBadge: {
    fontSize: 13,
  },
  groupContainer: {
    marginBottom: 12,
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 6,
  },
  groupDate: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  groupTotal: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 4,
  },
});
