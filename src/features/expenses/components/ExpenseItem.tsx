import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ExpenseWithCategory } from '../queries';
import { formatMoney } from '@/src/lib/money';
import { useAppTheme } from '@/src/theme';

interface ExpenseItemProps {
  expense: ExpenseWithCategory;
  onPress: () => void;
}

export function ExpenseItem({ expense, onPress }: ExpenseItemProps) {
  const { colors, spacing, borderRadius } = useAppTheme();
  const isIncome = expense.category?.type === 'income';

  return (
    <TouchableOpacity
      style={[styles.container, { backgroundColor: colors.surface }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View
        style={[
          styles.iconContainer,
          { backgroundColor: (expense.category?.color || colors.primary) + '20' },
        ]}
      >
        <Ionicons
          name={(expense.category?.icon as any) || 'receipt-outline'}
          size={20}
          color={expense.category?.color || colors.primary}
        />
      </View>

      <View style={styles.details}>
        <Text style={[styles.categoryName, { color: colors.text }]} numberOfLines={1}>
          {expense.category?.name || 'Uncategorized'}
        </Text>
        <View style={styles.subRow}>
          <View
            style={[
              styles.methodBadge,
              { backgroundColor: colors.surfaceSubtle },
            ]}
          >
            <Text style={[styles.methodText, { color: colors.textSecondary }]}>
              {expense.paymentMethod.toUpperCase()}
            </Text>
          </View>
          {expense.note ? (
            <Text style={[styles.noteText, { color: colors.textSecondary }]} numberOfLines={1}>
              {expense.note}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.amountContainer}>
        <Text
          style={[
            styles.amount,
            { color: isIncome ? colors.success : colors.text },
          ]}
        >
          {isIncome ? '+' : '-'}
          {formatMoney(expense.amountMinor, expense.currency)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    marginVertical: 4,
    borderRadius: 12,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  details: {
    flex: 1,
    justifyContent: 'center',
  },
  categoryName: {
    fontSize: 15,
    fontWeight: '600',
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  methodBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginRight: 8,
  },
  methodText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  noteText: {
    fontSize: 13,
    flex: 1,
  },
  amountContainer: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  amount: {
    fontSize: 15,
    fontWeight: '700',
  },
});
