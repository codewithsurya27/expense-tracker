import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Alert } from '@/src/lib/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { getAllCategories } from '@/src/features/categories/queries';
import {
  getExpenseById,
  updateExpense,
  softDeleteExpense,
} from '@/src/features/expenses/queries';
import { Category } from '@/src/db/schema';
import { parseMoney, sanitizeAmountInput, fromMinorUnits } from '@/src/lib/money';
import { useAppTheme } from '@/src/theme';

const PAYMENT_METHODS = ['cash', 'card', 'upi', 'bank', 'other'] as const;

export default function EditExpenseModal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();

  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCatId, setSelectedCatId] = useState<string>('');
  const [amountStr, setAmountStr] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'upi' | 'bank' | 'other'>('cash');
  const [currency, setCurrency] = useState<string>('INR');
  const [localDate, setLocalDate] = useState<string>('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function loadExpense() {
      if (!id) return;
      try {
        const [cats, exp] = await Promise.all([
          getAllCategories(),
          getExpenseById(id),
        ]);
        setCategories(cats);
        if (exp) {
          setSelectedCatId(exp.categoryId);
          setAmountStr(fromMinorUnits(exp.amountMinor).toString());
          setNote(exp.note || '');
          setPaymentMethod(exp.paymentMethod as any);
          setCurrency(exp.currency);
          setLocalDate(exp.localDate);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    loadExpense();
  }, [id]);

  const handleUpdate = async () => {
    if (!id) return;
    const minorUnits = parseMoney(amountStr);
    if (minorUnits <= 0) {
      Alert.alert('Invalid Amount', 'Please input an amount greater than 0.');
      return;
    }

    try {
      setSaving(true);
      await updateExpense(id, {
        amountMinor: minorUnits,
        categoryId: selectedCatId,
        note,
        localDate,
        paymentMethod,
      });

      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}

      router.back();
    } catch (err: any) {
      Alert.alert('Update Failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!id) return;
    Alert.alert('Delete Expense', 'Are you sure you want to delete this expense?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await softDeleteExpense(id);
            try {
              await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            } catch {}
            router.back();
          } catch (err: any) {
            Alert.alert('Delete Failed', err.message);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background, justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Edit Expense</Text>
        <TouchableOpacity
          onPress={handleUpdate}
          disabled={saving}
          style={[styles.saveHeaderBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={styles.saveHeaderText}>Save</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Amount */}
        <View style={[styles.amountCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.currencyLabel, { color: colors.textSecondary }]}>
            {currency}
          </Text>
          <TextInput
            style={[styles.amountInput, { color: colors.text }]}
            placeholder="0.00"
            placeholderTextColor={colors.textSecondary}
            keyboardType="decimal-pad"
            value={amountStr}
            onChangeText={(t) => setAmountStr(sanitizeAmountInput(t))}
          />
        </View>

        {/* Category selector */}
        <Text style={[styles.label, { color: colors.textSecondary }]}>Category</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll}>
          {categories.map((c) => {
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
        <Text style={[styles.label, { color: colors.textSecondary }]}>Payment Method</Text>
        <View style={styles.methodsRow}>
          {PAYMENT_METHODS.map((m) => {
            const isSelected = paymentMethod === m;
            return (
              <TouchableOpacity
                key={m}
                style={[
                  styles.methodBtn,
                  { backgroundColor: colors.surface },
                  isSelected && { backgroundColor: colors.primary },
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

        {/* Note */}
        <Text style={[styles.label, { color: colors.textSecondary }]}>Note</Text>
        <TextInput
          style={[styles.textInput, { backgroundColor: colors.surface, color: colors.text }]}
          placeholder="Note"
          placeholderTextColor={colors.textSecondary}
          value={note}
          onChangeText={setNote}
        />

        {/* Delete Action */}
        <TouchableOpacity
          style={[styles.deleteBtn, { backgroundColor: colors.dangerLight }]}
          onPress={handleDelete}
        >
          <Ionicons name="trash-outline" size={20} color={colors.danger} />
          <Text style={[styles.deleteBtnText, { color: colors.danger }]}>Delete Expense</Text>
        </TouchableOpacity>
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
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 14,
    marginTop: 28,
    gap: 8,
  },
  deleteBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
