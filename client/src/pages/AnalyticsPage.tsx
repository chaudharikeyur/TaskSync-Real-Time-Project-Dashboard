import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import Chart from 'react-apexcharts';
import type { ApexOptions } from 'apexcharts';
import { AlertTriangle, CheckCircle2, Download, Flame, Layers } from 'lucide-react';
import type { RootState } from '../store';
import {
  useGetAnalyticsQuery,
  useGetProjectsQuery,
  useGetTasksQuery,
} from '../store/apiSlice';
import { pushToast } from '../store/uiSlice';
import { exportProjectToExcel } from '../utils/exportExcel';
import { LoadingFallback } from '../components/common/LoadingFallback';
import { TaskModal } from '../components/kanban/TaskModal';

export const AnalyticsPage: React.FC = () => {
  const dispatch = useDispatch();
  const activeProjectId = useSelector((s: RootState) => s.ui.activeProjectId);

  const { data: projects = [] } = useGetProjectsQuery();
  const { data: analytics, isLoading } = useGetAnalyticsQuery(activeProjectId);
  const { data: tasks = [] } = useGetTasksQuery(activeProjectId);
  const [exporting, setExporting] = useState(false);

  const activeProject = projects.find((p) => p.id === activeProjectId);

  if (isLoading || !analytics) {
    return <LoadingFallback label="Loading ApexCharts analytics engine..." />;
  }

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportProjectToExcel(
        tasks,
        activeProject?.name ?? 'TaskSync Analytics',
        analytics
      );
      dispatch(
        pushToast({
          title: 'Executive Report Ready',
          message: 'Exported Tasks and Executive Summary sheets to Excel.',
          variant: 'success',
        })
      );
    } catch {
      dispatch(
        pushToast({
          title: 'Export failed',
          message: 'Could not generate Excel report.',
          variant: 'error',
        })
      );
    } finally {
      setExporting(false);
    }
  };

  const velocityOptions: ApexOptions = {
    chart: { type: 'area', toolbar: { show: false }, background: 'transparent', foreColor: '#94a3b8' },
    theme: { mode: 'dark' },
    colors: ['#6366f1', '#10b981'],
    dataLabels: { enabled: false },
    stroke: { curve: 'smooth', width: 2.5 },
    fill: {
      type: 'gradient',
      gradient: { shadeIntensity: 1, opacityFrom: 0.35, opacityTo: 0.05 },
    },
    grid: { borderColor: '#1e293b', strokeDashArray: 4 },
    xaxis: { categories: analytics.velocitySeries.map((v) => v.date) },
    yaxis: { min: 0, forceNiceScale: true },
    legend: { position: 'top', horizontalAlign: 'right' },
  };

  const velocitySeries = [
    { name: 'Tasks Created', data: analytics.velocitySeries.map((v) => v.created) },
    { name: 'Tasks Completed', data: analytics.velocitySeries.map((v) => v.completed) },
  ];

  const statusOptions: ApexOptions = {
    chart: { type: 'donut', background: 'transparent', foreColor: '#94a3b8' },
    theme: { mode: 'dark' },
    labels: analytics.statusBreakdown.map((s) => s.status.replace('_', ' ').toUpperCase()),
    colors: ['#64748b', '#0ea5e9', '#6366f1', '#f59e0b', '#10b981'],
    stroke: { colors: ['#0f172a'] },
    legend: { position: 'bottom' },
    plotOptions: {
      pie: {
        donut: {
          size: '68%',
          labels: {
            show: true,
            total: { show: true, label: 'Total Tasks', color: '#cbd5e1' },
          },
        },
      },
    },
  };

  const statusSeries = analytics.statusBreakdown.map((s) => s.count);

  const priorityOptions: ApexOptions = {
    chart: { type: 'bar', toolbar: { show: false }, background: 'transparent', foreColor: '#94a3b8' },
    theme: { mode: 'dark' },
    plotOptions: { bar: { borderRadius: 6, distributed: true, columnWidth: '48%' } },
    colors: ['#64748b', '#38bdf8', '#f59e0b', '#f43f5e'],
    dataLabels: { enabled: true },
    legend: { show: false },
    grid: { borderColor: '#1e293b', strokeDashArray: 4 },
    xaxis: {
      categories: analytics.priorityBreakdown.map((p) => p.priority.toUpperCase()),
    },
  };

  const prioritySeries = [
    { name: 'Tasks', data: analytics.priorityBreakdown.map((p) => p.count) },
  ];

  const workloadOptions: ApexOptions = {
    chart: {
      type: 'bar',
      stacked: true,
      toolbar: { show: false },
      background: 'transparent',
      foreColor: '#94a3b8',
    },
    theme: { mode: 'dark' },
    colors: ['#6366f1', '#10b981'],
    plotOptions: { bar: { horizontal: true, borderRadius: 4, barHeight: '55%' } },
    grid: { borderColor: '#1e293b', strokeDashArray: 4 },
    xaxis: { categories: analytics.assigneeWorkload.map((w) => w.name) },
    legend: { position: 'top', horizontalAlign: 'right' },
  };

  const workloadSeries = [
    { name: 'Active', data: analytics.assigneeWorkload.map((w) => w.active) },
    { name: 'Completed', data: analytics.assigneeWorkload.map((w) => w.completed) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">Analytics & Sprint Reports</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Live project telemetry powered by ApexCharts and RTK Query cache synchronization.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={exporting}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:bg-indigo-500 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" />
          {exporting ? 'Exporting Report...' : 'Export Excel Report (.xlsx)'}
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Completion Rate</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{analytics.summary.completionRate}%</p>
          <p className="mt-1 text-xs text-slate-400">
            {analytics.summary.doneTasks} of {analytics.summary.totalTasks} tasks done
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Story Points Delivered</span>
            <Flame className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {analytics.summary.completedStoryPoints}{' '}
            <span className="text-sm font-normal text-slate-400">
              / {analytics.summary.totalStoryPoints} pts
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-400">Sprint velocity progress</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active / In Review</span>
            <Layers className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {analytics.summary.inProgressTasks}
          </p>
          <p className="mt-1 text-xs text-slate-400">Currently in flight</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Overdue Items</span>
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{analytics.summary.overdueCount}</p>
          <p className="mt-1 text-xs text-slate-400">Past due date & open</p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="text-sm font-semibold text-white">7-Day Throughput Trend</h2>
          <p className="text-xs text-slate-400">Created vs completed tasks over the past week</p>
          <div className="mt-3">
            <Chart options={velocityOptions} series={velocitySeries} type="area" height={280} />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="text-sm font-semibold text-white">Status Distribution</h2>
          <p className="text-xs text-slate-400">Current board breakdown by workflow stage</p>
          <div className="mt-3">
            <Chart options={statusOptions} series={statusSeries} type="donut" height={280} />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="text-sm font-semibold text-white">Priority Distribution</h2>
          <p className="text-xs text-slate-400">Task volume grouped by urgency level</p>
          <div className="mt-3">
            <Chart options={priorityOptions} series={prioritySeries} type="bar" height={280} />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="text-sm font-semibold text-white">Team Workload Balance</h2>
          <p className="text-xs text-slate-400">Active vs completed tasks per team member</p>
          <div className="mt-3">
            <Chart options={workloadOptions} series={workloadSeries} type="bar" height={280} />
          </div>
        </div>
      </div>

      <TaskModal />
    </div>
  );
};

export default AnalyticsPage;
