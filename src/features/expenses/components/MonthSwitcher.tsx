import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useUIStore } from '@/src/store/ui';
import { formatMonthDisplay } from '@/src/lib/dates';
import { useAppTheme } from '@/src/theme';

export function MonthSwitcher() {
  const { selectedMonth, prevMonth, nextMonth } = useUIStore();
  const { colors } = useAppTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <TouchableOpacity
        onPress={prevMonth}
        style={styles.button}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      >
        <Ionicons name="chevron-back" size={22} color={colors.primary} />
      </TouchableOpacity>

      <Text style={[styles.monthLabel, { color: colors.text }]}>
        {formatMonthDisplay(selectedMonth)}
      </Text>

      <TouchableOpacity
        onPress={nextMonth}
        style={styles.button}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      >
        <Ionicons name="chevron-forward" size={22} color={colors.primary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 12,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  button: {
    padding: 6,
  },
  monthLabel: {
    fontSize: 16,
    fontWeight: '700',
  },
});
