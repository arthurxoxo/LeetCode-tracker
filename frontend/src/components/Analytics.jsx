import React, { useMemo, useState } from 'react';
import { useProblems } from '../context/ProblemContext';
import { useAuth } from '../context/AuthContext';

// Helper: returns "YYYY-MM-DD" in LOCAL timezone (not UTC)
const toLocalKey = (date) => {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export default function Analytics() {
  const { user } = useAuth();
  const { problems, loading } = useProblems();
  const [hoveredCell, setHoveredCell] = useState(null);

  // Merge local solved counts & LeetCode calendar counts per LOCAL day (no double counting)
  const dailySolvedMap = useMemo(() => {
    const solvedMap = {};

    problems
      .filter((p) => p.status === 'Solved' && p.date)
      .forEach((p) => {
        const dateKey = toLocalKey(p.date);
        solvedMap[dateKey] = (solvedMap[dateKey] || 0) + 1;
      });

    if (user?.leetcodeCalendar && user.leetcodeCalendar !== '{}') {
      try {
        const calendar = JSON.parse(user.leetcodeCalendar);
        Object.entries(calendar).forEach(([timestamp, count]) => {
          if (count > 0) {
            const dateStr = toLocalKey(new Date(parseInt(timestamp, 10) * 1000));
            solvedMap[dateStr] = Math.max(solvedMap[dateStr] || 0, count);
          }
        });
      } catch (err) {
        console.error('Error parsing leetcode calendar in Analytics:', err);
      }
    }

    return solvedMap;
  }, [problems, user]);

  // Compute stats breakdown & streaks
  const stats = useMemo(() => {
    const hasLeetcode = user?.leetcodeStats && user.leetcodeStats.solvedAll > 0;
    const solvedProblems = problems.filter((p) => p.status === 'Solved');

    const totalSolved = hasLeetcode ? user.leetcodeStats.solvedAll : solvedProblems.length;
    const easy = hasLeetcode ? user.leetcodeStats.solvedEasy : solvedProblems.filter((p) => p.difficulty === 'Easy').length;
    const medium = hasLeetcode ? user.leetcodeStats.solvedMedium : solvedProblems.filter((p) => p.difficulty === 'Medium').length;
    const hard = hasLeetcode ? user.leetcodeStats.solvedHard : solvedProblems.filter((p) => p.difficulty === 'Hard').length;

    // Calculate tag frequencies
    const tagMap = {};
    solvedProblems.forEach((p) => {
      if (p.tags) {
        p.tags.forEach((tag) => {
          const t = tag.trim();
          if (t) tagMap[t] = (tagMap[t] || 0) + 1;
        });
      }
    });

    const topTags = Object.entries(tagMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    // Streak & active days calculation using local keys
    const activeDates = Object.keys(dailySolvedMap).filter((k) => dailySolvedMap[k] > 0);
    const activeSet = new Set(activeDates);

    let currentStreak = 0;
    const todayKey = toLocalKey(new Date());
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = toLocalKey(yesterday);

    if (activeSet.has(todayKey) || activeSet.has(yesterdayKey)) {
      const checkDate = new Date();
      checkDate.setHours(0, 0, 0, 0);
      if (!activeSet.has(todayKey) && activeSet.has(yesterdayKey)) {
        checkDate.setDate(checkDate.getDate() - 1);
      }
      while (activeSet.has(toLocalKey(checkDate))) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      }
    }

    let longestStreak = 0;
    let tempStreak = 0;
    let prevDate = null;
    const sortedAsc = [...activeDates].sort();
    for (const dateStr of sortedAsc) {
      const curr = new Date(dateStr);
      if (prevDate === null) {
        tempStreak = 1;
      } else {
        const diffDays = Math.round((curr - prevDate) / (1000 * 60 * 60 * 24));
        if (diffDays === 1) tempStreak++;
        else if (diffDays > 1) {
          longestStreak = Math.max(longestStreak, tempStreak);
          tempStreak = 1;
        }
      }
      prevDate = curr;
    }
    longestStreak = Math.max(longestStreak, tempStreak);

    return {
      totalSolved,
      easy,
      medium,
      hard,
      topTags,
      topicsCount: Object.keys(tagMap).length,
      currentStreak,
      longestStreak,
      hasLeetcode,
    };
  }, [problems, user, dailySolvedMap]);

  // Heatmap generation: 52 weeks (columns) x 7 days (rows) = full year (364 days)
  const { heatmapData, activeDaysInWindow, totalSolvesInWindow } = useMemo(() => {
    const columns = [];
    let activeCount = 0;
    let totalCount = 0;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayKey = toLocalKey(today);

    const currentSunday = new Date(today);
    currentSunday.setDate(today.getDate() - today.getDay());

    const startDate = new Date(currentSunday);
    startDate.setDate(currentSunday.getDate() - 51 * 7);

    for (let c = 0; c < 52; c++) {
      const colDays = [];
      for (let r = 0; r < 7; r++) {
        const d = new Date(startDate);
        d.setDate(startDate.getDate() + (c * 7 + r));
        const key = toLocalKey(d);

        const isFuture = d > today;
        const count = isFuture ? 0 : (dailySolvedMap[key] || 0);
        const isToday = key === todayKey;

        if (!isFuture && count > 0) {
          activeCount++;
          totalCount += count;
        }

        let level = 0;
        if (!isFuture && count > 0) {
          if (count === 1) level = 1;
          else if (count === 2) level = 2;
          else level = 3;
        }

        colDays.push({
          date: d,
          dateKey: key,
          count,
          level,
          isToday,
          isFuture,
        });
      }
      columns.push(colDays);
    }

    return { heatmapData: columns, activeDaysInWindow: activeCount, totalSolvesInWindow: totalCount };
  }, [dailySolvedMap]);

  // Extract month labels for heatmap top row positioning (avoid colliding first label)
  const heatmapMonths = useMemo(() => {
    const labels = [];
    let lastMonth = '';

    heatmapData.forEach((col, index) => {
      const firstDayCol = col[0].date;
      const monthName = firstDayCol.toLocaleDateString('en-US', { month: 'short' });
      if (monthName !== lastMonth) {
        // Avoid crowded label right before the end or right at col 0 overlapping col 1
        if (labels.length === 0 || index - labels[labels.length - 1].index >= 3) {
          labels.push({ label: monthName, index });
        }
        lastMonth = monthName;
      }
    });

    return labels;
  }, [heatmapData]);

  // SVG Area Chart: Cumulative solved count over last 12 weeks (no double counting)
  const chartData = useMemo(() => {
    const weeks = [];
    const entries = Object.entries(dailySolvedMap).map(([key, count]) => ({
      date: new Date(`${key}T00:00:00`),
      count,
    }));

    for (let i = 11; i >= 0; i--) {
      const boundaryDate = new Date();
      boundaryDate.setHours(23, 59, 59, 999);
      boundaryDate.setDate(boundaryDate.getDate() - i * 7);

      const cumulativeCount = entries.reduce(
        (sum, e) => (e.date <= boundaryDate ? sum + e.count : sum),
        0
      );

      weeks.push({
        label: boundaryDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        shortLabel: `Wk ${12 - i}`,
        val: cumulativeCount,
      });
    }

    const paddingLeft = 46;
    const paddingRight = 24;
    const paddingTop = 26;
    const paddingBottom = 34;
    const chartWidth = 760;
    const chartHeight = 220;

    const graphWidth = chartWidth - paddingLeft - paddingRight;
    const graphHeight = chartHeight - paddingTop - paddingBottom;

    const maxVal = Math.max(...weeks.map((w) => w.val), 5);

    const points = weeks.map((w, index) => {
      const x = paddingLeft + (index / (weeks.length - 1)) * graphWidth;
      const y = paddingTop + graphHeight - (w.val / maxVal) * graphHeight;
      return { ...w, x, y };
    });

    let pathD = '';
    let areaD = '';

    if (points.length > 0) {
      pathD = `M ${points[0].x} ${points[0].y}`;
      for (let i = 1; i < points.length; i++) {
        const prev = points[i - 1];
        const curr = points[i];
        const midX = (prev.x + curr.x) / 2;
        pathD += ` C ${midX} ${prev.y}, ${midX} ${curr.y}, ${curr.x} ${curr.y}`;
      }

      areaD =
        `${pathD} L ${points[points.length - 1].x} ${paddingTop + graphHeight} ` +
        `L ${points[0].x} ${paddingTop + graphHeight} Z`;
    }

    return {
      points,
      pathD,
      areaD,
      chartWidth,
      chartHeight,
      paddingLeft,
      paddingRight,
      paddingTop,
      graphWidth,
      graphHeight,
      maxVal,
    };
  }, [dailySolvedMap]);

  if (loading && problems.length === 0) {
    return (
      <div className="loading-screen">
        <div className="spinner"></div>
        <p>Crunching analytical models...</p>
      </div>
    );
  }

  return (
    <div className="analytics-container">
      {/* Page Intro Strip */}
      <section className="page-header-strip card">
        <div>
          <p className="banner-date">Performance Overview</p>
          <h1>Analytics &amp; Activity</h1>
          <p className="card-description no-margin">
            Deep dive into your consistency, difficulty balance, and full-year submission rhythm.
          </p>
        </div>
        <span className={`banner-sync-pill ${stats.hasLeetcode ? 'synced' : 'local'}`}>
          <span className="status-dot" />
          {stats.hasLeetcode ? 'LeetCode + Local Merged' : 'Local Data Only'}
        </span>
      </section>

      {/* KPI Row */}
      <section className="stats-row">
        <div className="card stat-card total">
          <div className="stat-icon-wrapper">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
          <div className="stat-info">
            <span className="stat-label">Active Days (1y)</span>
            <strong className="stat-value">{activeDaysInWindow}</strong>
          </div>
        </div>

        <div className="card stat-card solved">
          <div className="stat-icon-wrapper">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          </div>
          <div className="stat-info">
            <span className="stat-label">Solves (1y)</span>
            <strong className="stat-value">{totalSolvesInWindow}</strong>
          </div>
        </div>

        <div className="card stat-card streak">
          <div className="stat-icon-wrapper">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 3z" />
            </svg>
          </div>
          <div className="stat-info">
            <span className="stat-label font-orange">Best Streak</span>
            <strong className="stat-value font-orange">{stats.longestStreak} {stats.longestStreak === 1 ? 'Day' : 'Days'}</strong>
          </div>
        </div>

        <div className="card stat-card review">
          <div className="stat-icon-wrapper">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              <line x1="7" y1="7" x2="7.01" y2="7" />
            </svg>
          </div>
          <div className="stat-info">
            <span className="stat-label font-amber">Topics Covered</span>
            <strong className="stat-value font-amber">{stats.topicsCount}</strong>
          </div>
        </div>
      </section>

      {/* Overview Analytics Headers */}
      <section className="analytics-header-grid">
        <div className="card analytics-summary-card">
          <h3>Difficulty Distribution</h3>
          <p className="card-description">Overview of solved problem counts across each difficulty tier.</p>
          <div className="analytics-summary-content">
            <div className="accuracy-main">
              <strong>{stats.totalSolved}</strong>
              <span>Total Solved</span>
            </div>
            <div className="accuracy-breakdown-bars">
              <div className="breakdown-bar-item">
                <span className="label text-easy">Easy</span>
                <div className="bar-wrapper">
                  <div className="bar-fill bg-easy" style={{ width: `${stats.totalSolved > 0 ? Math.min(100, (stats.easy / stats.totalSolved) * 100) : 0}%` }}></div>
                </div>
                <span className="value">{stats.easy}</span>
              </div>
              <div className="breakdown-bar-item">
                <span className="label text-medium">Medium</span>
                <div className="bar-wrapper">
                  <div className="bar-fill bg-medium" style={{ width: `${stats.totalSolved > 0 ? Math.min(100, (stats.medium / stats.totalSolved) * 100) : 0}%` }}></div>
                </div>
                <span className="value">{stats.medium}</span>
              </div>
              <div className="breakdown-bar-item">
                <span className="label text-hard">Hard</span>
                <div className="bar-wrapper">
                  <div className="bar-fill bg-hard" style={{ width: `${stats.totalSolved > 0 ? Math.min(100, (stats.hard / stats.totalSolved) * 100) : 0}%` }}></div>
                </div>
                <span className="value">{stats.hard}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Top Topic Tag breakdown */}
        <div className="card topics-card">
          <h3>Top Tags Distribution</h3>
          <p className="card-description">Your most frequent solved problem categories from workspace logs.</p>
          {stats.topTags.length === 0 ? (
            <div className="empty-state-analytics">
              <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                <line x1="7" y1="7" x2="7.01" y2="7" />
              </svg>
              <p>Add comma-separated tags to solved problems in Tracker to unlock topic insights.</p>
            </div>
          ) : (
            <div className="top-tags-bar-chart">
              {stats.topTags.map((tag) => {
                const maxCount = Math.max(...stats.topTags.map((t) => t.count), 1);
                const pct = (tag.count / maxCount) * 100;
                return (
                  <div key={tag.name} className="tag-bar-row">
                    <span className="tag-bar-name">#{tag.name}</span>
                    <div className="tag-bar-track">
                      <div className="tag-bar-fill" style={{ width: `${pct}%` }}></div>
                    </div>
                    <strong className="tag-bar-count">{tag.count}</strong>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="analytics-grid-full">
        {/* Heatmap Card */}
        <div className="card heatmap-card">
          <div className="heatmap-header">
            <div>
              <h3>Activity Heatmap</h3>
              <p className="card-description">
                Submission frequency grid mapping solved problems over the past 52 weeks (local timezone).
              </p>
            </div>
            {/* Heatmap Legend */}
            <div className="heatmap-legend">
              <span>Less</span>
              <div className="legend-cell level-0"></div>
              <div className="legend-cell level-1"></div>
              <div className="legend-cell level-2"></div>
              <div className="legend-cell level-3"></div>
              <span>More</span>
            </div>
          </div>

          <div className="heatmap-grid-scroll-wrapper">
            <div className="heatmap-grid-container">
              {/* Row Names (Mon, Wed, Fri) */}
              <div className="heatmap-row-labels">
                <span></span>
                <span>Mon</span>
                <span></span>
                <span>Wed</span>
                <span></span>
                <span>Fri</span>
                <span></span>
              </div>

              <div className="heatmap-grid-body">
                {/* Month headers row */}
                <div className="heatmap-month-header">
                  {heatmapMonths.map((m) => (
                    <span
                      key={m.index}
                      style={{ gridColumnStart: m.index + 1 }}
                      className="month-label"
                    >
                      {m.label}
                    </span>
                  ))}
                </div>

                {/* Heatmap Columns */}
                <div className="heatmap-columns-wrapper">
                  {heatmapData.map((col, cIdx) => (
                    <div key={cIdx} className="heatmap-column">
                      {col.map((day) => (
                        <div
                          key={day.dateKey}
                          className={`heatmap-cell level-${day.level}${day.isToday ? ' heatmap-today' : ''}${day.isFuture ? ' heatmap-future' : ''}`}
                          title={day.isToday ? `Today — ${day.count} solved` : day.isFuture ? 'Future' : `${day.count} solved on ${day.date.toLocaleDateString()}`}
                          onMouseEnter={() => !day.isFuture && setHoveredCell(day)}
                          onMouseLeave={() => setHoveredCell(null)}
                        ></div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Interactive detail label */}
          <div className="heatmap-detail-status">
            {hoveredCell ? (
              <p>
                <strong>{hoveredCell.count} {hoveredCell.count === 1 ? 'problem' : 'problems'}</strong> solved on{' '}
                {new Date(hoveredCell.date).toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' })}
                {hoveredCell.isToday ? ' (Today)' : ''}
              </p>
            ) : (
              <p className="hint">
                Hover over any tile to inspect daily counts &bull; White outline marks today &bull; Current streak: <strong>{stats.currentStreak}d</strong>
              </p>
            )}
          </div>
        </div>

        {/* SVG Cumulative Chart Card */}
        <div className="card line-chart-card">
          <div className="card-header">
            <div>
              <h3>Cumulative Solve Curve (12 Weeks)</h3>
              <p className="card-description">Smoothed progression of unique daily solves merged over the past 12 weeks.</p>
            </div>
            <span className="card-meta-pill">Peak: {chartData.points[chartData.points.length - 1]?.val ?? 0}</span>
          </div>
          
          <div className="chart-svg-wrapper">
            <svg
              viewBox={`0 0 ${chartData.chartWidth} ${chartData.chartHeight}`}
              width="100%"
              preserveAspectRatio="xMidYMid meet"
            >
              <defs>
                <linearGradient id="chartAreaGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Dashed Horizontal Grid Lines */}
              {[0, 0.5, 1].map((ratio) => {
                const y = chartData.paddingTop + chartData.graphHeight * ratio;
                return (
                  <line
                    key={ratio}
                    x1={chartData.paddingLeft}
                    y1={y}
                    x2={chartData.chartWidth - chartData.paddingRight}
                    y2={y}
                    stroke={ratio === 1 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.07)'}
                    strokeDasharray={ratio === 1 ? undefined : '4 5'}
                    strokeWidth="1"
                  />
                );
              })}

              {/* Y Axis Labels */}
              <text x={chartData.paddingLeft - 10} y={chartData.paddingTop + 4} fill="rgba(255,255,255,0.45)" fontSize="11" textAnchor="end">
                {chartData.maxVal}
              </text>
              <text x={chartData.paddingLeft - 10} y={chartData.paddingTop + chartData.graphHeight / 2 + 4} fill="rgba(255,255,255,0.45)" fontSize="11" textAnchor="end">
                {Math.round(chartData.maxVal / 2)}
              </text>
              <text x={chartData.paddingLeft - 10} y={chartData.paddingTop + chartData.graphHeight + 4} fill="rgba(255,255,255,0.45)" fontSize="11" textAnchor="end">
                0
              </text>

              {/* Area Under Curve */}
              {chartData.areaD && (
                <path d={chartData.areaD} fill="url(#chartAreaGradient)" />
              )}

              {/* Stroke Line */}
              {chartData.pathD && (
                <path
                  d={chartData.pathD}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Dots & Labels */}
              {chartData.points.map((p, idx) => (
                <g key={idx} className="chart-point-group">
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="10"
                    fill="transparent"
                  />
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="4"
                    fill="#0a0a0a"
                    stroke="#34d399"
                    strokeWidth="2"
                  />
                  <text
                    x={p.x}
                    y={p.y - 12}
                    fill="#fafafa"
                    fontSize="11"
                    fontWeight="600"
                    textAnchor="middle"
                    className="chart-dot-value"
                  >
                    {p.val}
                  </text>
                  {(idx % 2 === 0 || idx === chartData.points.length - 1) && (
                    <text
                      x={p.x}
                      y={chartData.paddingTop + chartData.graphHeight + 20}
                      fill="rgba(255,255,255,0.45)"
                      fontSize="10"
                      textAnchor="middle"
                    >
                      {p.label}
                    </text>
                  )}
                </g>
              ))}
            </svg>
          </div>
        </div>
      </section>
    </div>
  );
}
