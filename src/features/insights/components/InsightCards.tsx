import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { formatMoney } from '@/src/lib/money';
import { useAppTheme } from '@/src/theme';
import type { Insights } from '../analysis';

const GOOD = '#10B981';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function Card({ label, value, sub, subColor }: { label: string; value: string; sub?: string; subColor?: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.value, { color: colors.text }]} numberOfLines={1}>{value}</Text>
      {sub ? <Text style={[styles.sub, { color: subColor ?? colors.textSecondary }]}>{sub}</Text> : null}
    </View>
  );
}

export function InsightCards({ data }: { data: Insights }) {
  const { colors } = useAppTheme();
  const up = data.changePct !== null && data.changePct > 0;

  const changeText =
    data.changePct === null
      ? 'Nothing logged last month'
      : `${up ? '▲' : '▼'} ${Math.abs(data.changePct)}% vs last month`;

  const maxRate = Math.max(1, ...data.savingsHistory.map((h) => h.rate));

  return (
    <View style={styles.wrap}>
      <Text style={[styles.heading, { color: colors.text }]}>Highlights</Text>

      <View style={styles.grid}>
        <Card
          label="Spent"
          value={formatMoney(data.spendMinor)}
          sub={changeText}
          subColor={data.changePct === null ? undefined : up ? colors.danger : GOOD}
        />
        <Card
          label="Daily average"
          value={data.dailyAverageMinor !== null ? formatMoney(data.dailyAverageMinor) : '—'}
          sub={data.projectedMinor !== null ? `On track for ${formatMoney(data.projectedMinor)}` : undefined}
        />
        <Card
          label="Top category"
          value={data.topCategory ? data.topCategory.name : '—'}
          sub={data.topCategory ? `${data.topCategory.sharePct}% of spending` : undefined}
        />
        <Card
          label="Savings rate"
          value={`${data.savingsRate}%`}
          sub={`Income ${formatMoney(data.incomeMinor)}`}
        />
      </View>

      <View style={[styles.panel, { backgroundColor: colors.surface }]}>
        <Text style={[styles.panelTitle, { color: colors.text }]}>What changed vs last month</Text>
        {data.moves.length === 0 ? (
          <Text style={[styles.muted, { color: colors.textSecondary }]}>
            {data.previousSpendMinor === 0 ? 'No spending last month to compare.' : 'Spending is steady by category.'}
          </Text>
        ) : (
          data.moves.map((m) => {
            const increase = m.deltaMinor > 0;
            return (
              <View key={m.categoryId} style={styles.moveRow}>
                <View style={[styles.dot, { backgroundColor: m.color }]} />
                <Text style={[styles.moveName, { color: colors.text }]} numberOfLines={1}>{m.name}</Text>
                <Text style={[styles.moveAmount, { color: increase ? colors.danger : GOOD }]}>
                  {increase ? '+' : '−'}{formatMoney(Math.abs(m.deltaMinor))}
                </Text>
              </View>
            );
          })
        )}
      </View>

      <View style={[styles.panel, { backgroundColor: colors.surface }]}>
        <Text style={[styles.panelTitle, { color: colors.text }]}>Savings rate, last 6 months</Text>
        <View style={styles.bars}>
          {data.savingsHistory.map((h) => {
            const [, m] = h.month.split('-');
            const height = Math.max(4, (Math.max(0, h.rate) / maxRate) * 80);
            return (
              <View key={h.month} style={styles.barCol}>
                <Text style={[styles.barValue, { color: colors.textSecondary }]}>{h.rate}%</Text>
                <View style={[styles.bar, { height, backgroundColor: colors.primary }]} />
                <Text style={[styles.barLabel, { color: colors.textSecondary }]}>{MONTHS[parseInt(m, 10) - 1]}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 8 },
  heading: { fontSize: 17, fontWeight: '700', marginHorizontal: 20, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, gap: 8 },
  card: { width: '48%', padding: 14, borderRadius: 16, flexGrow: 1 },
  label: { fontSize: 12, fontWeight: '600' },
  value: { fontSize: 18, fontWeight: '800', marginTop: 4 },
  sub: { fontSize: 12, marginTop: 4, fontWeight: '600' },
  panel: { marginHorizontal: 16, marginTop: 12, padding: 16, borderRadius: 16 },
  panelTitle: { fontSize: 15, fontWeight: '700', marginBottom: 8 },
  muted: { fontSize: 13 },
  moveRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  moveName: { flex: 1, fontSize: 14, fontWeight: '500' },
  moveAmount: { fontSize: 14, fontWeight: '700' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 120, paddingTop: 8 },
  barCol: { alignItems: 'center', flex: 1 },
  bar: { width: 18, borderRadius: 6 },
  barValue: { fontSize: 10, marginBottom: 4 },
  barLabel: { fontSize: 11, marginTop: 4 },
});
