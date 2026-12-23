import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const headers = [
    'Training Title',
    'Date',
    'Start Time',
    'End Time',
    'Location',
    'Trainer ID',
    'Participant IDs',
    'Status',
    'Description',
  ];

  // Sample rows matching the fixed Training Catalog.
  // Leave Description blank to auto-fill official topics from the catalog!
  const sampleRows = [
    [
      'New Joiner Induction',
      '2026-12-23',
      '09:30',
      '11:00',
      'Training Hall A',
      '4917',
      '18683, 17212',
      'COMPLETED',
      '',
    ],
    [
      'Fire Safety Training',
      '2026-12-24',
      '14:00',
      '16:00',
      'Factory Ground',
      '4917',
      '18683, 19378',
      'SCHEDULED',
      '',
    ],
    [
      'On-the-Job Training (OJT)',
      '2026-12-25',
      '10:00 AM',
      '12:30 PM',
      'Production Floor',
      '',
      '19367',
      'COMPLETED',
      '',
    ],
  ];

  const csvRows = [
    headers.map((h) => `"${h}"`).join(','),
    ...sampleRows.map((row) =>
      row.map((field) => `"${String(field).replace(/"/g, '""')}"`).join(',')
    ),
  ];

  const csvContent = '\uFEFF' + csvRows.join('\n');

  return new NextResponse(csvContent, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="training_upload_template.csv"',
    },
  });
}
