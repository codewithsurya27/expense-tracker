import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Alert } from '@/src/lib/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { getAllCategories } from '@/src/features/categories/queries';
import { createExpense } from '@/src/features/expenses/queries';
import { getDefaultCurrency } from '@/src/features/settings/queries';
import { Category } from '@/src/db/schema';
import { parseMoney, sanitizeAmountInput } from '@/src/lib/money';
import { getLocalDate } from '@/src/lib/dates';
import { useAppTheme } from '@/src/theme';

const PAYMENT_METHODS = ['cash', 'card', 'upi', 'bank', 'other'] as const;
type PaymentMethod = (typeof PAYMENT_METHODS)[number];
type EntryType = 'expense' | 'income';

export default function NewEntryModal() {
  const { colors } = useAppTheme();

  const [entryType, setEntryType] = useState<EntryType>('expense');
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCatId, setSelectedCatId] = useState<string>('');
  const [amountStr, setAmountStr] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [currency, setCurrency] = useState<string>('INR');
  const [localDate, setLocalDate] = useState<string>(getLocalDate());
  const [saving, setSaving] = useState<boolean>(false);

  const isIncome = entryType === 'income';
  const accent = isIncome ? colors.success : colors.primary;

  useEffect(() => {
    getAllCategories().then(setCategories);
    getDefaultCurrency().then(setCurrency);
  }, []);

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.type === entryType),
    [categories, entryType]
  );

  // Keep the selected category valid for the current entry type.
  useEffect(() => {
    if (visibleCategories.some((c) => c.id === selectedCatId)) return;
    const preferred = isIncome ? visibleCategories.find((c) => c.name === 'Salary') : undefined;
    const fallback = preferred ?? visibleCategories[0];
    setSelectedCatId(fallback ? fallback.id : '');
  }, [visibleCategories, selectedCatId, isIncome]);

  const switchType = (type: EntryType) => {
    setEntryType(type);
    if (type === 'income' && paymentMethod === 'cash') setPaymentMethod('bank');
    if (type === 'expense' && paymentMethod === 'bank') setPaymentMethod('cash');
  };

  const handleSave = async () => {
    const minorUnits = parseMoney(amountStr);
    if (minorUnits <= 0) {
      Alert.alert('Invalid Amount', `Please enter an ${isIncome ? 'income' : 'expense'} amount greater than 0.`);
      return;
    }
    if (!selectedCatId) {
      Alert.alert('Select Category', 'Please select a category for this transaction.');
      return;
    }

    try {
      setSaving(true);
      // The category's type (expense or income) decides how the row is counted in totals.
      await createExpense({
        amountMinor: minorUnits,
        currency,
        categoryId: selectedCatId,
        note,
        localDate,
        occurredAt: new Date().toISOString(),
        paymentMethod,
        recurringId: null,
      });

      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}

      router.back();
    } catch (err: any) {
      Alert.alert('Save Failed', err.message || 'Could not record transaction.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>
          {isIncome ? 'Add Income' : 'Add Expense'}
        </Text>
        <TouchableOpacity
          onPress={handleSave}
          disabled={saving}
          style={[styles.saveHeaderBtn, { backgroundColor: accent }]}
        >
          <Text style={styles.saveHeaderText}>Save</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Expense / Income toggle */}
        <View style={[styles.typeToggle, { backgroundColor: colors.surface }]}>
          {(['expense', 'income'] as const).map((t) => {
            const active = entryType === t;
            const activeColor = t === 'income' ? colors.success : colors.primary;
            return (
              <TouchableOpacity
                key={t}
                style={[styles.typeBtn, active && { backgroundColor: activeColor }]}
                onPress={() => switchType(t)}
              >
                <Text style={[styles.typeBtnText, { color: active ? '#FFF' : colors.text }]}>
                  {t === 'income' ? 'Income / Salary' : 'Expense'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Amount Input */}
        <View style={[styles.amountCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.currencyLabel, { color: colors.textSecondary }]}>{currency}</Text>
          <TextInput
            style={[styles.amountInput, { color: isIncome ? colors.success : colors.text }]}
            placeholder="0.00"
            placeholderTextColor={colors.textSecondary}
            keyboardType="decimal-pad"
            value={amountStr}
            onChangeText={(t) => setAmountStr(sanitizeAmountInput(t))}
            autoFocus
          />
        </View>

        {/* Category selector */}
        <Text style={[styles.label, { color: colors.textSecondary }]}>Category</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll}>
          {visibleCategories.map((c) => {
            const isSelected = selectedCatId === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                style={[
                  styles.catChip,
                  { backgroundColor: colors.surface },
                  isSelected && { backgroundColor: c.color },
                ]}
                onPress={() => setSelectedCatId(c.id)}
              >
                <Ionicons
                  name={(c.icon as any) || 'pricetag'}
                  size={18}
                  color={isSelected ? '#FFF' : c.color}
                />
                <Text
                  style={[
                    styles.catChipText,
                    { color: isSelected ? '#FFF' : colors.text },
                    isSelected && { fontWeight: '700' },
                  ]}
                >
                  {c.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Payment method */}
        <Text style={[styles.label, { color: colors.textSecondary }]}>
          {isIncome ? 'Received Via' : 'Payment Method'}
        </Text>
        <View style={styles.methodsRow}>
          {PAYMENT_METHODS.map((m) => {
            const isSelected = paymentMethod === m;
            return (
              <TouchableOpacity
                key={m}
                style={[
                  styles.methodBtn,
                  { backgroundColor: colors.surface },
                  isSelected && { backgroundColor: accent },
                ]}
                onPress={() => setPaymentMethod(m)}
              >
                <Text
                  style={[
                    styles.methodBtnText,
                    { color: isSelected ? '#FFF' : colors.text },
                    isSelected && { fontWeight: '700' },
                  ]}
                >
                  {m.toUpperCase()}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Date Input */}
        <Text style={[styles.label, { color: colors.textSecondary }]}>Date (YYYY-MM-DD)</Text>
        <TextInput
          style={[styles.textInput, { backgroundColor: colors.surface, color: colors.text }]}
          value={localDate}
          onChangeText={setLocalDate}
        />

        {/* Optional Note */}
        <Text style={[styles.label, { color: colors.textSecondary }]}>Note (Optional)</Text>
        <TextInput
          style={[styles.textInput, { backgroundColor: colors.surface, color: colors.text }]}
          placeholder={isIncome ? 'e.g. March salary' : 'What was this for?'}
          placeholderTextColor={colors.textSecondary}
          value={note}
          onChangeText={setNote}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  closeBtn: {
    padding: 6,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  saveHeaderBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  saveHeaderText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 14,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  typeToggle: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    marginTop: 8,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  typeBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  amountCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    borderRadius: 20,
    marginVertical: 12,
  },
  currencyLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  amountInput: {
    fontSize: 48,
    fontWeight: '800',
    marginTop: 4,
    textAlign: 'center',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 16,
    marginBottom: 8,
  },
  catScroll: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    marginRight: 8,
    gap: 6,
  },
  catChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  methodsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  methodBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  methodBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  textInput: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 14,
    fontSize: 15,
  },
});
