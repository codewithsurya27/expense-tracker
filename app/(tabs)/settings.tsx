import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { Alert } from '@/src/lib/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  getDefaultCurrency,
  setDefaultCurrency,
  getAppLockEnabled,
  setAppLockEnabled,
} from '@/src/features/settings/queries';
import { getExpensesForMonth } from '@/src/features/expenses/queries';
import { expensesToCSV, shareCSV } from '@/src/lib/csv';
import { useUIStore } from '@/src/store/ui';
import { useAppTheme } from '@/src/theme';
import { AccountSection } from '@/src/auth/AccountSection';

export default function SettingsScreen() {
  const { colors } = useAppTheme();
  const { selectedMonth } = useUIStore();

  const [currency, setCurrencyState] = useState('INR');
  const [appLock, setAppLockState] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    getDefaultCurrency().then(setCurrencyState);
    getAppLockEnabled().then(setAppLockState);
  }, []);

  const handleToggleLock = async (value: boolean) => {
    if (value) {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (!hasHardware || !isEnrolled) {
        Alert.alert(
          'Biometrics Unavailable',
          'Biometric hardware or enrolled fingerprints/faces were not found on this device.'
        );
        return;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Confirm biometric authentication to enable app lock',
      });

      if (!result.success) {
        return;
      }
    }

    setAppLockState(value);
    await setAppLockEnabled(value);
  };

  const handleExportCSV = async () => {
    try {
      setExporting(true);
      const exps = await getExpensesForMonth(selectedMonth);
      if (exps.length === 0) {
        Alert.alert('No Data', 'No records found to export for the selected month.');
        return;
      }
      const csv = expensesToCSV(exps, currency);
      await shareCSV(csv, `expenses_${selectedMonth}.csv`);
    } catch (err: any) {
      Alert.alert('Export Failed', err.message || 'Unable to generate CSV.');
    } finally {
      setExporting(false);
    }
  };

  const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD'];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Settings & Privacy</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        {/* Currency selection */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Default Currency</Text>
          <Text style={[styles.sectionSub, { color: colors.textSecondary }]}>
            Format for new transactions and reports
          </Text>

          <View style={styles.currencyRow}>
            {CURRENCIES.map((curr) => {
              const active = currency === curr;
              return (
                <TouchableOpacity
                  key={curr}
                  style={[
                    styles.currencyChip,
                    active && { backgroundColor: colors.primary },
                    { borderColor: colors.border },
                  ]}
                  onPress={async () => {
                    setCurrencyState(curr);
                    await setDefaultCurrency(curr);
                  }}
                >
                  <Text
                    style={[
                      styles.currencyChipText,
                      active && { color: '#FFF', fontWeight: '700' },
                    ]}
                  >
                    {curr}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <AccountSection />

        {/* Security */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface }]}>
          <View style={styles.rowBetween}>
            <View>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Biometric Lock</Text>
              <Text style={[styles.sectionSub, { color: colors.textSecondary }]}>
                Require FaceID or Fingerprint on app open
              </Text>
            </View>
            <Switch
              value={appLock}
              onValueChange={handleToggleLock}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>
        </View>

        {/* Data & Export */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Export & Backup</Text>
          <Text style={[styles.sectionSub, { color: colors.textSecondary }]}>
            Download offline CSV files for spreadsheets
          </Text>

          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: colors.primaryLight }]}
            onPress={handleExportCSV}
            disabled={exporting}
          >
            <Ionicons name="document-text-outline" size={20} color={colors.primary} />
            <Text style={[styles.actionBtnText, { color: colors.primary }]}>
              {exporting ? 'Generating CSV...' : `Export ${selectedMonth} CSV`}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Install on iPhone */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Install on iPhone</Text>
          <Text style={[styles.sectionSub, { color: colors.textSecondary }]}>
            Open this app's web address in Safari, tap the Share button, then choose Add to Home Screen. It opens full-screen like a native app. Your data stays in this browser on this phone.
          </Text>
        </View>

        {/* About info */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>App Information</Text>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Architecture</Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>Offline-First Local SQLite</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Engine</Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>Expo + Drizzle ORM</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Precision</Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>Minor Currency Units (Int)</Text>
          </View>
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
  sectionCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 18,
    borderRadius: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionSub: {
    fontSize: 13,
    marginTop: 2,
    marginBottom: 12,
  },
  currencyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  currencyChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  currencyChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    marginTop: 6,
  },
  actionBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
  },
  infoLabel: {
    fontSize: 14,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
  },
});
