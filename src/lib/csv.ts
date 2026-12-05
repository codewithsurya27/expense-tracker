import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { ExpenseWithCategory } from '../features/expenses/queries';
import { fromMinorUnits } from './money';

/**
 * Transforms an array of expenses with categories into CSV string
 */
export function expensesToCSV(
  expenses: ExpenseWithCategory[],
  defaultCurrency: string = 'INR'
): string {
  const headers = ['ID', 'Date', 'Time (UTC)', 'Category', 'Type', 'Amount', 'Currency', 'Payment Method', 'Note'];

  const rows = expenses.map((exp) => {
    const formattedAmount = fromMinorUnits(exp.amountMinor).toFixed(2);
    const escapedNote = `"${(exp.note || '').replace(/"/g, '""')}"`;
    const categoryName = `"${(exp.category?.name || 'Uncategorized').replace(/"/g, '""')}"`;

    return [
      exp.id,
      exp.localDate,
      exp.occurredAt,
      categoryName,
      exp.category?.type || 'expense',
      formattedAmount,
      exp.currency || defaultCurrency,
      exp.paymentMethod,
      escapedNote,
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

/**
 * Saves and opens native share sheet for the CSV
 */
export async function shareCSV(csvContent: string, fileName: string = 'expenses_export.csv'): Promise<void> {
  const isAvailable = await Sharing.isAvailableAsync();
  if (!isAvailable) {
    throw new Error('Sharing is not available on this platform/device');
  }

  const fileUri = `${FileSystem.cacheDirectory}${fileName}`;
  await FileSystem.writeAsStringAsync(fileUri, csvContent, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  await Sharing.shareAsync(fileUri, {
    mimeType: 'text/csv',
    dialogTitle: 'Export Expenses CSV',
    UTI: 'public.comma-separated-values-text',
  });
}
