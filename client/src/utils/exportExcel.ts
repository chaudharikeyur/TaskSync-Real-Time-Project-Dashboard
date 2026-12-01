import type { AnalyticsResponse, Task } from '../types';

export async function exportProjectToExcel(
  tasks: Task[],
  projectName: string,
  analytics?: AnalyticsResponse
): Promise<void> {
  // Dynamically import exceljs so the heavy spreadsheet engine is code-split on demand
  const ExcelJSModule = await import('exceljs');
  const ExcelJS = ExcelJSModule.default ?? (ExcelJSModule as unknown as typeof import('exceljs'));

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TaskSync Real-Time Dashboard';
  workbook.created = new Date();

  const tasksSheet = workbook.addWorksheet('Tasks', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  tasksSheet.columns = [
    { header: 'Key', key: 'id', width: 12 },
    { header: 'Title', key: 'title', width: 42 },
    { header: 'Status', key: 'status', width: 15 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Assignee', key: 'assignee', width: 20 },
    { header: 'Story Points', key: 'storyPoints', width: 14 },
    { header: 'Tags', key: 'tags', width: 24 },
    { header: 'Due Date', key: 'dueDate', width: 14 },
    { header: 'Last Updated', key: 'updatedAt', width: 20 },
  ];

  const headerRow = tasksSheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF4F46E5' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 26;

  for (const task of tasks) {
    const row = tasksSheet.addRow({
      id: task.id,
      title: task.title,
      status: task.status.replace('_', ' ').toUpperCase(),
      priority: task.priority.toUpperCase(),
      assignee: task.assignee?.name ?? 'Unassigned',
      storyPoints: task.storyPoints,
      tags: task.tags.join(', '),
      dueDate: task.dueDate ?? '—',
      updatedAt: new Date(task.updatedAt).toLocaleString(),
    });
    row.alignment = { vertical: 'middle', wrapText: true };
  }

  tasksSheet.autoFilter = {
    from: 'A1',
    to: 'I1',
  };

  if (analytics) {
    const summarySheet = workbook.addWorksheet('Executive Summary');
    summarySheet.columns = [
      { header: 'Metric / Category', key: 'label', width: 32 },
      { header: 'Value', key: 'value', width: 22 },
    ];

    const sHeader = summarySheet.getRow(1);
    sHeader.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    sHeader.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0F172A' },
    };
    sHeader.height = 24;

    summarySheet.addRow({ label: 'Project Name', value: projectName });
    summarySheet.addRow({ label: 'Generated At', value: new Date().toLocaleString() });
    summarySheet.addRow({ label: 'Total Tasks', value: analytics.summary.totalTasks });
    summarySheet.addRow({ label: 'Completed Tasks', value: analytics.summary.doneTasks });
    summarySheet.addRow({
      label: 'Completion Rate',
      value: `${analytics.summary.completionRate}%`,
    });
    summarySheet.addRow({
      label: 'Story Points Delivered',
      value: `${analytics.summary.completedStoryPoints} / ${analytics.summary.totalStoryPoints}`,
    });
    summarySheet.addRow({ label: 'Overdue Tasks', value: analytics.summary.overdueCount });
    summarySheet.addRow({ label: '', value: '' });

    const breakHeader = summarySheet.addRow({ label: 'Status Breakdown', value: 'Task Count' });
    breakHeader.font = { bold: true };
    for (const s of analytics.statusBreakdown) {
      summarySheet.addRow({
        label: s.status.replace('_', ' ').toUpperCase(),
        value: s.count,
      });
    }

    summarySheet.addRow({ label: '', value: '' });
    const teamHeader = summarySheet.addRow({ label: 'Assignee Workload', value: 'Story Points' });
    teamHeader.font = { bold: true };
    for (const member of analytics.assigneeWorkload) {
      summarySheet.addRow({
        label: `${member.name} (${member.active} active, ${member.completed} done)`,
        value: member.points,
      });
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const safeName = projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  anchor.href = url;
  anchor.download = `${safeName}-report-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
