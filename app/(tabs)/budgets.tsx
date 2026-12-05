import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  RefreshControl,
} from 'react-native';
import { Alert } from '@/src/lib/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useUIStore } from '@/src/store/ui';
import {
  getBudgetsForMonth,
  createBudget,
  deleteBudget,
  BudgetWithSpent,
} from '@/src/features/budgets/queries';
import { getAllCategories } from '@/src/features/categories/queries';
import { Category } from '@/src/db/schema';
import { MonthSwitcher } from '@/src/features/expenses/components/MonthSwitcher';
import { formatMoney, toMinorUnits, parseMoney, sanitizeAmountInput, fromMinorUnits } from '@/src/lib/money';
import { useAppTheme } from '@/src/theme';

export default function BudgetsScreen() {
  const { colors } = useAppTheme();
  const { selectedMonth } = useUIStore();

  const [budgets, setBudgets] = useState<BudgetWithSpent[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);

  // Modal form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null); // null = overall
  const [amountInput, setAmountInput] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [bList, cList] = await Promise.all([
        getBudgetsForMonth(selectedMonth),
        getAllCategories(),
      ]);
      setBudgets(bList);
      setCategories(cList.filter((c) => c.type === 'expense'));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [selectedMonth]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleSaveBudget = async () => {
    const minor = parseMoney(amountInput);
    if (minor <= 0) {
      Alert.alert('Invalid Amount', 'Please provide a valid budget amount.');
      return;
    }

    try {
      await createBudget({
        categoryId: selectedCategoryId,
        amountMinor: minor,
        currency: 'INR',
        period: 'monthly',
        startMonth: selectedMonth,
      });
      setIsModalOpen(false);
      setAmountInput('');
      setSelectedCategoryId(null);
      loadData();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not save budget.');
    }
  };

  const handleDeleteBudget = (id: string) => {
    Alert.alert('Remove Budget', 'Are you sure you want to delete this budget?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteBudget(id);
          loadData();
        },
      },
    ]);
  };

  const getStatusColor = (status: BudgetWithSpent['status']) => {
    if (status === 'exceeded') return colors.danger;
    if (status === 'warning') return colors.warning;
    return colors.success;
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.topHeader}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>Budgets & Targets</Text>
          <Text style={[styles.subTitle, { color: colors.textSecondary }]}>
            Stay on track with spending limits
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
          onPress={() => setIsModalOpen(true)}
        >
          <Ionicons name="add" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        <MonthSwitcher />

        {budgets.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="wallet-outline" size={48} color={colors.textSecondary} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No Budgets Configured</Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              Set up monthly limits for categories or an overall monthly cap.
            </Text>
          </View>
        ) : (
          budgets.map((b) => {
            const isOverall = !b.categoryId;
            const progressColor = getStatusColor(b.status);
            const cappedPercent = Math.min(b.percentage, 100);

            return (
              <TouchableOpacity
                key={b.id}
                style={[styles.budgetCard, { backgroundColor: colors.surface }]}
                onLongPress={() => handleDeleteBudget(b.id)}
                activeOpacity={0.8}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.headerLeft}>
                    <View
                      style={[
                        styles.badgeIcon,
                        {
                          backgroundColor: (b.categoryColor || colors.primary) + '20',
                        },
                      ]}
                    >
                      <Ionicons
                        name={(b.categoryIcon as any) || 'wallet'}
                        size={18}
                        color={b.categoryColor || colors.primary}
                      />
                    </View>
                    <View>
                      <Text style={[styles.budgetName, { color: colors.text }]}>
                        {isOverall ? 'Overall Monthly Budget' : b.categoryName}
                      </Text>
                      <Text style={[styles.budgetRange, { color: colors.textSecondary }]}>
                        {formatMoney(b.spentMinor)} of {formatMoney(b.amountMinor)}
                      </Text>
                    </View>
                  </View>

                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.percentageLabel, { color: progressColor }]}>
                      {b.percentage}%
                    </Text>
                    {b.status === 'exceeded' && (
                      <Text style={[styles.statusTag, { color: colors.danger }]}>Exceeded</Text>
                    )}
                  </View>
                </View>

                {/* Progress bar */}
                <View style={[styles.progressTrack, { backgroundColor: colors.surfaceSubtle }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${cappedPercent}%`,
                        backgroundColor: progressColor,
                      },
                    ]}
                  />
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Add Budget Modal */}
      <Modal visible={isModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Add New Budget</Text>
              <TouchableOpacity onPress={() => setIsModalOpen(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Budget Target</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
              <TouchableOpacity
                style={[
                  styles.chip,
                  selectedCategoryId === null && { backgroundColor: colors.primary },
                  { borderColor: colors.border },
                ]}
                onPress={() => setSelectedCategoryId(null)}
              >
                <Text
                  style={[
                    styles.chipText,
                    selectedCategoryId === null && { color: '#FFF', fontWeight: '700' },
                  ]}
                >
                  Overall Spend
                </Text>
              </TouchableOpacity>

              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.chip,
                    selectedCategoryId === cat.id && { backgroundColor: colors.primary },
                    { borderColor: colors.border },
                  ]}
                  onPress={() => setSelectedCategoryId(cat.id)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selectedCategoryId === cat.id && { color: '#FFF', fontWeight: '700' },
                    ]}
                  >
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              Budget Amount (INR)
            </Text>
            <TextInput
              style={[
                styles.amountInput,
                { backgroundColor: colors.surfaceSubtle, color: colors.text, borderColor: colors.border },
              ]}
              keyboardType="numeric"
              placeholder="e.g. 15000"
              placeholderTextColor={colors.textSecondary}
              value={amountInput}
              onChangeText={(t) => setAmountInput(sanitizeAmountInput(t))}
            />

            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
              onPress={handleSaveBudget}
            >
              <Text style={styles.saveBtnText}>Save Budget</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
  },
  subTitle: {
    fontSize: 13,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetCard: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badgeIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  budgetName: {
    fontSize: 15,
    fontWeight: '700',
  },
  budgetRange: {
    fontSize: 13,
    marginTop: 2,
  },
  percentageLabel: {
    fontSize: 16,
    fontWeight: '800',
  },
  statusTag: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  chipText: {
    fontSize: 13,
    color: '#6B7280',
  },
  amountInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 24,
  },
  saveBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
