'use client';

import React, { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ARABIC_MONTHS,
  formatDateArabicShort,
  formatDateArabicWithYear,
  formatUtcMsToYmd,
  parseYmdToEgyptMidnightUtcMs,
} from '@/lib/adminAnalytics';
import styles from './DateFilter.module.css';

interface DateFilterProps {
  todayDateStr?: string;
}

type CalendarMode = 'range' | 'multi';

const WEEKDAYS_AR = ['سبت', 'أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'];
const DAY_MS = 24 * 60 * 60 * 1000;

function formatYmd(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseYmdParts(ymd: string): { year: number; month: number; day: number } | null {
  if (parseYmdToEgyptMidnightUtcMs(ymd) === null) return null;
  const [y, m, d] = ymd.split('-').map(Number);
  return { year: y, month: m - 1, day: d };
}

export default function DateFilter({ todayDateStr }: DateFilterProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const todayYmd = useMemo(
    () =>
      todayDateStr && parseYmdToEgyptMidnightUtcMs(todayDateStr) !== null
        ? todayDateStr
        : formatUtcMsToYmd(Date.now()),
    [todayDateStr]
  );

  const todayParts = useMemo(
    () => parseYmdParts(todayYmd) || { year: 2026, month: 11, day: 14 },
    [todayYmd]
  );

  // Derive active selection from URL query parameters
  const urlState = useMemo(() => {
    const rawPeriod = searchParams.get('period') || 'all';
    const rawFrom = searchParams.get('from') || '';
    const rawTo = searchParams.get('to') || '';
    const rawDays = searchParams.get('days') || '';

    if (rawPeriod === 'custom') {
      const parsedDays = Array.from(
        new Set(
          rawDays
            .split(',')
            .map((s) => s.trim())
            .filter((s) => parseYmdToEgyptMidnightUtcMs(s) !== null)
        )
      )
        .sort((a, b) => a.localeCompare(b))
        .slice(0, 366);

      if (parsedDays.length >= 1) {
        return {
          selectValue: 'custom',
          isCustomActive: true,
          mode: 'multi' as CalendarMode,
          from: parsedDays[0],
          to: parsedDays[parsedDays.length - 1],
          days: parsedDays,
        };
      }

      const fromOk = parseYmdToEgyptMidnightUtcMs(rawFrom) !== null;
      const toOk = parseYmdToEgyptMidnightUtcMs(rawTo) !== null;
      if (fromOk || toOk) {
        const a = fromOk ? rawFrom : rawTo;
        const b = toOk ? rawTo : rawFrom;
        const start = a <= b ? a : b;
        const end = a <= b ? b : a;
        return {
          selectValue: 'custom',
          isCustomActive: true,
          mode: 'range' as CalendarMode,
          from: start,
          to: end,
          days: [] as string[],
        };
      }
    }

    const validPresets = new Set([
      'all',
      'today',
      'yesterday',
      '7d',
      'last_week',
      '30d',
      'last_month',
      '90d',
      '1y',
    ]);

    return {
      selectValue: validPresets.has(rawPeriod) ? rawPeriod : 'all',
      isCustomActive: false,
      mode: 'range' as CalendarMode,
      from: '',
      to: '',
      days: [] as string[],
    };
  }, [searchParams]);

  // Draft state for calendar popover (initialized fresh whenever opened)
  const [mode, setMode] = useState<CalendarMode>('range');
  const [rangeStart, setRangeStart] = useState<string | null>(null);
  const [rangeEnd, setRangeEnd] = useState<string | null>(null);
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [hoverDay, setHoverDay] = useState<string | null>(null);
  const [viewYear, setViewYear] = useState<number>(todayParts.year);
  const [viewMonth, setViewMonth] = useState<number>(todayParts.month);

  const openCalendar = () => {
    setHoverDay(null);
    if (urlState.isCustomActive) {
      if (urlState.mode === 'multi') {
        setMode('multi');
        setSelectedDays(urlState.days);
        setRangeStart(null);
        setRangeEnd(null);
        const anchor = parseYmdParts(urlState.days[urlState.days.length - 1]);
        setViewYear(anchor?.year ?? todayParts.year);
        setViewMonth(anchor?.month ?? todayParts.month);
      } else {
        setMode('range');
        setRangeStart(urlState.from || null);
        setRangeEnd(urlState.to && urlState.to !== urlState.from ? urlState.to : null);
        setSelectedDays([]);
        const anchor = parseYmdParts(urlState.to || urlState.from);
        setViewYear(anchor?.year ?? todayParts.year);
        setViewMonth(anchor?.month ?? todayParts.month);
      }
    } else {
      setMode('range');
      setRangeStart(null);
      setRangeEnd(null);
      setSelectedDays([]);
      setViewYear(todayParts.year);
      setViewMonth(todayParts.month);
    }
    setIsOpen(true);
  };

  // Close popover on Escape or outside click
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [isOpen]);

  const navigateTo = (url: string) => {
    startTransition(() => {
      router.push(url, { scroll: false });
    });
  };

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === 'custom') {
      openCalendar();
      return;
    }
    setIsOpen(false);
    navigateTo(`/admin?period=${val}`);
  };

  const handleModeSwitch = (nextMode: CalendarMode) => {
    if (nextMode === mode) return;
    setHoverDay(null);
    if (nextMode === 'multi') {
      if (selectedDays.length === 0 && rangeStart) {
        if (!rangeEnd || rangeEnd === rangeStart) {
          setSelectedDays([rangeStart]);
        } else {
          const sMs = parseYmdToEgyptMidnightUtcMs(rangeStart);
          const eMs = parseYmdToEgyptMidnightUtcMs(rangeEnd);
          if (sMs !== null && eMs !== null && Math.round((eMs - sMs) / DAY_MS) <= 31) {
            const list: string[] = [];
            for (let t = sMs; t <= eMs; t += DAY_MS) {
              list.push(formatUtcMsToYmd(t));
            }
            setSelectedDays(list);
          } else {
            setSelectedDays([rangeStart, rangeEnd]);
          }
        }
      }
    } else {
      if (!rangeStart && selectedDays.length > 0) {
        setRangeStart(selectedDays[0]);
        setRangeEnd(
          selectedDays.length > 1 ? selectedDays[selectedDays.length - 1] : null
        );
      }
    }
    setMode(nextMode);
  };

  const handleDayClick = (ymd: string) => {
    if (ymd > todayYmd) return;

    if (mode === 'multi') {
      setSelectedDays((prev) =>
        prev.includes(ymd)
          ? prev.filter((d) => d !== ymd)
          : [...prev, ymd].sort((a, b) => a.localeCompare(b))
      );
      return;
    }

    // Range / Single day mode
    if (!rangeStart || (rangeStart && rangeEnd)) {
      setRangeStart(ymd);
      setRangeEnd(null);
      return;
    }

    if (ymd === rangeStart) {
      return;
    }

    if (ymd < rangeStart) {
      setRangeEnd(rangeStart);
      setRangeStart(ymd);
    } else {
      setRangeEnd(ymd);
    }
  };

  const handleApply = () => {
    if (mode === 'multi') {
      if (selectedDays.length === 0) return;
      setIsOpen(false);
      navigateTo(`/admin?period=custom&days=${selectedDays.join(',')}`);
      return;
    }

    if (!rangeStart) return;
    const from = rangeStart;
    const to = rangeEnd || rangeStart;
    setIsOpen(false);
    navigateTo(`/admin?period=custom&from=${from}&to=${to}`);
  };

  const handleClearDraft = () => {
    setRangeStart(null);
    setRangeEnd(null);
    setSelectedDays([]);
    setHoverDay(null);
  };

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const canGoNextMonth =
    viewYear < todayParts.year ||
    (viewYear === todayParts.year && viewMonth < todayParts.month);

  const goNextMonth = () => {
    if (!canGoNextMonth) return;
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const yearOptions = useMemo(() => {
    const startYear = Math.min(2024, todayParts.year - 2);
    const years: number[] = [];
    for (let y = todayParts.year; y >= startYear; y--) {
      years.push(y);
    }
    return years;
  }, [todayParts.year]);

  // Build calendar cells for current (viewYear, viewMonth) aligned to Saturday-start weeks
  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const leadingBlanks = (firstWeekday + 1) % 7;
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();

    const cells: Array<{ day: number; ymd: string } | null> = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, ymd: formatYmd(viewYear, viewMonth, d) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  // Active button label when custom dates are applied
  const calendarButtonLabel = useMemo(() => {
    if (!urlState.isCustomActive) return 'الأجندة';

    if (urlState.mode === 'multi' && urlState.days.length > 1) {
      return `${urlState.days.length} أيام محددة`;
    }

    const fromMs = parseYmdToEgyptMidnightUtcMs(urlState.from);
    const toMs = parseYmdToEgyptMidnightUtcMs(urlState.to);
    if (fromMs === null) return 'الأجندة';
    if (toMs === null || urlState.from === urlState.to) {
      return formatDateArabicWithYear(fromMs);
    }
    return `${formatDateArabicShort(fromMs)} - ${formatDateArabicShort(toMs)}`;
  }, [urlState]);

  // Draft preview text inside popover
  const draftSummaryText = useMemo(() => {
    if (mode === 'multi') {
      if (selectedDays.length === 0) return 'لم يتم اختيار أي يوم بعد';
      if (selectedDays.length === 1) {
        const ms = parseYmdToEgyptMidnightUtcMs(selectedDays[0]);
        return ms ? `يوم واحد: ${formatDateArabicWithYear(ms)}` : selectedDays[0];
      }
      const preview = selectedDays
        .slice(0, 3)
        .map((d) => {
          const ms = parseYmdToEgyptMidnightUtcMs(d);
          return ms ? formatDateArabicShort(ms) : d;
        })
        .join('، ');
      const extra = selectedDays.length > 3 ? ` (+${selectedDays.length - 3})` : '';
      return `${selectedDays.length} أيام محددة: ${preview}${extra}`;
    }

    if (!rangeStart) return 'اختر يوماً واحداً أو حدد بداية ونهاية الفترة';
    const sMs = parseYmdToEgyptMidnightUtcMs(rangeStart);
    if (!rangeEnd || rangeEnd === rangeStart) {
      return sMs ? `اليوم المحدد: ${formatDateArabicWithYear(sMs)}` : rangeStart;
    }
    const eMs = parseYmdToEgyptMidnightUtcMs(rangeEnd);
    if (sMs !== null && eMs !== null) {
      const span = Math.round((eMs - sMs) / DAY_MS) + 1;
      return `من ${formatDateArabicShort(sMs)} إلى ${formatDateArabicWithYear(eMs)} (${span} يوم)`;
    }
    return `${rangeStart} - ${rangeEnd}`;
  }, [mode, rangeStart, rangeEnd, selectedDays]);

  const canApply = mode === 'multi' ? selectedDays.length > 0 : Boolean(rangeStart);
  const hasDraft =
    mode === 'multi' ? selectedDays.length > 0 : Boolean(rangeStart || rangeEnd);

  // Preview bounds while hovering in range mode
  const hoverBounds = useMemo(() => {
    if (mode !== 'range' || !rangeStart || rangeEnd || !hoverDay || hoverDay === rangeStart) {
      return null;
    }
    return hoverDay < rangeStart
      ? { min: hoverDay, max: rangeStart }
      : { min: rangeStart, max: hoverDay };
  }, [mode, rangeStart, rangeEnd, hoverDay]);

  return (
    <div ref={containerRef} className={styles.wrapper}>
      <label htmlFor="dashboard-period-select" className={styles.label}>
        الفترة الزمنية:
      </label>

      <select
        id="dashboard-period-select"
        value={urlState.selectValue}
        onChange={handleSelectChange}
        className={styles.select}
      >
        <option value="all">كل الأوقات</option>
        <option value="today">اليوم</option>
        <option value="yesterday">أمس</option>
        <option value="7d">آخر 7 أيام</option>
        <option value="last_week">الأسبوع السابق</option>
        <option value="30d">آخر 30 يوم</option>
        <option value="last_month">الشهر السابق</option>
        <option value="90d">آخر 90 يوم</option>
        <option value="1y">آخر سنة</option>
        <option value="custom">تخصيص من الأجندة...</option>
      </select>

      <button
        type="button"
        onClick={() => (isOpen ? setIsOpen(false) : openCalendar())}
        aria-expanded={isOpen}
        aria-label="اختيار يوم أو أيام من الأجندة"
        className={`${styles.calendarBtn} ${urlState.isCustomActive ? styles.calendarBtnActive : ''}`}
      >
        <span aria-hidden="true">📅</span>
        <span>{calendarButtonLabel}</span>
      </button>

      {isPending && <span className={styles.pendingBadge}>جاري التحديث...</span>}

      {isOpen && (
        <div className={styles.popover} role="dialog" aria-label="أجندة اختيار التاريخ">
          <div className={styles.popoverHeader}>
            <span className={styles.popoverTitle}>أجندة الفترة الزمنية</span>
            <button
              type="button"
              className={styles.closeBtn}
              onClick={() => setIsOpen(false)}
              aria-label="إغلاق الأجندة"
            >
              ×
            </button>
          </div>

          <div className={styles.modeTabs} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'range'}
              onClick={() => handleModeSwitch('range')}
              className={`${styles.modeTab} ${mode === 'range' ? styles.modeTabActive : ''}`}
            >
              يوم / فترة متصلة
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'multi'}
              onClick={() => handleModeSwitch('multi')}
              className={`${styles.modeTab} ${mode === 'multi' ? styles.modeTabActive : ''}`}
            >
              أيام متفرقة
            </button>
          </div>

          <p className={styles.hint}>
            {mode === 'range'
              ? 'اضغط على يوم واحد، أو حدد يوم البداية ثم يوم النهاية'
              : 'اضغط على أي أيام من الأجندة لاختيارها أو إلغائها'}
          </p>

          <div className={styles.monthNav}>
            <button
              type="button"
              className={styles.navArrow}
              onClick={goPrevMonth}
              aria-label="الشهر السابق"
              title="الشهر السابق"
            >
              ›
            </button>

            <div className={styles.monthSelectors}>
              <select
                aria-label="اختر الشهر"
                className={styles.miniSelect}
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
              >
                {ARABIC_MONTHS.map((mName, idx) => {
                  const isFutureMonth = viewYear === todayParts.year && idx > todayParts.month;
                  return (
                    <option key={mName} value={idx} disabled={isFutureMonth}>
                      {mName}
                    </option>
                  );
                })}
              </select>

              <select
                aria-label="اختر السنة"
                className={styles.miniSelect}
                value={viewYear}
                onChange={(e) => {
                  const nextY = Number(e.target.value);
                  setViewYear(nextY);
                  if (nextY === todayParts.year && viewMonth > todayParts.month) {
                    setViewMonth(todayParts.month);
                  }
                }}
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className={styles.navArrow}
              onClick={goNextMonth}
              disabled={!canGoNextMonth}
              aria-label="الشهر التالي"
              title="الشهر التالي"
            >
              ‹
            </button>
          </div>

          <div className={styles.weekdaysGrid}>
            {WEEKDAYS_AR.map((wd) => (
              <div key={wd} className={styles.weekdayCell}>
                {wd}
              </div>
            ))}
          </div>

          <div className={styles.daysGrid} onMouseLeave={() => setHoverDay(null)}>
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return <div key={`blank-${idx}`} aria-hidden="true" />;
              }

              const { day, ymd } = cell;
              const isDisabled = ymd > todayYmd;
              const isToday = ymd === todayYmd;

              let isSelected = false;
              let isInRange = false;
              let isPreviewRange = false;

              if (mode === 'multi') {
                isSelected = selectedDays.includes(ymd);
              } else {
                isSelected = ymd === rangeStart || ymd === rangeEnd;
                if (rangeStart && rangeEnd && ymd > rangeStart && ymd < rangeEnd) {
                  isInRange = true;
                } else if (hoverBounds && ymd > hoverBounds.min && ymd < hoverBounds.max) {
                  isPreviewRange = true;
                }
              }

              const cellClasses = [
                styles.dayCell,
                isToday ? styles.dayToday : '',
                isInRange ? styles.dayInRange : '',
                isPreviewRange ? styles.dayPreviewRange : '',
                isSelected ? styles.daySelected : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <button
                  key={ymd}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => handleDayClick(ymd)}
                  onMouseEnter={() => {
                    if (!isDisabled && mode === 'range' && rangeStart && !rangeEnd) {
                      setHoverDay(ymd);
                    }
                  }}
                  aria-pressed={isSelected}
                  className={cellClasses}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className={styles.summaryBox}>{draftSummaryText}</div>

          <div className={styles.footer}>
            <button
              type="button"
              className={styles.clearBtn}
              onClick={handleClearDraft}
              disabled={!hasDraft}
            >
              مسح
            </button>
            <button
              type="button"
              className={styles.applyBtn}
              onClick={handleApply}
              disabled={!canApply}
            >
              تطبيق
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
