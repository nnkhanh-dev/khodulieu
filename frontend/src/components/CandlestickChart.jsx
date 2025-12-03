import React, { useEffect, useRef } from "react";
import { createChart } from "lightweight-charts";

// CandlestickChart
// Props:
// - data: array of { timestamp|time|date, open, high, low, close }
// - upColor, downColor: optional colors
const CandlestickChart = ({
  data = [],
  upColor = "#00C853",
  downColor = "#D32F2F",
  title = "Candlestick Chart",
  timeframe,
  onTimeframeChange,
}) => {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const mapPoint = (d) => {
    // Normalize time to UNIX seconds (number) which lightweight-charts accepts.
    let t = d.timestamp ?? d.time ?? d.date ?? d.time_close ?? d.datetime;

    // If it's a Date object
    if (t instanceof Date) {
      t = Math.floor(t.getTime() / 1000);
    }

    // If it's a numeric string, convert
    if (typeof t === "string") {
      // Try parsing ISO string
      const ms = Date.parse(t);
      if (!Number.isNaN(ms)) {
        t = Math.floor(ms / 1000);
      } else {
        // If it's like '2025-12-01' keep as-is (lightweight-charts accepts YYYY-MM-DD strings)
        // but prefer numeric seconds when possible
        const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : null;
        if (!dateOnly) t = undefined;
      }
    }

    if (typeof t === "number") {
      // If milliseconds were provided as a large number, convert to seconds
      if (t > 1e12) t = Math.floor(t / 1000);
    }

    const open = d.open ?? d.o ?? d.O;
    const high = d.high ?? d.h ?? d.H;
    const low = d.low ?? d.l ?? d.L;
    const close = d.close ?? d.c ?? d.C ?? d.price ?? d.close_price;

    return {
      time: t,
      open: open !== undefined ? Number(open) : NaN,
      high: high !== undefined ? Number(high) : NaN,
      low: low !== undefined ? Number(low) : NaN,
      close: close !== undefined ? Number(close) : NaN,
    };
  };
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // create chart
    const chart = createChart(container, {
      width: container.clientWidth,
      height: 420,
      layout: {
        background: { color: "#0f1724" },
        textColor: "#9CA3AF",
      },
      grid: {
        vertLines: { color: "#111827" },
        horzLines: { color: "#111827" },
      },
      rightPriceScale: { visible: true },
      timeScale: { timeVisible: true, secondsVisible: false },
    });
    chartRef.current = chart;

    const candleSeries = chart.addCandlestickSeries({
      upColor,
      downColor,
      borderVisible: true,
      wickUpColor: upColor,
      wickDownColor: downColor,
    });

    const setSeriesData = (arr) => {
      const mapped = (arr || [])
        .map(mapPoint)
        .filter((p) => {
          const okTime = p.time !== undefined && p.time !== null && (typeof p.time === "number" || typeof p.time === "string");
          const okNumbers = Number.isFinite(p.open) && Number.isFinite(p.high) && Number.isFinite(p.low) && Number.isFinite(p.close);
          return okTime && okNumbers;
        });
      // Always set data (empty array will clear the series)
      candleSeries.setData(mapped);
    };

    setSeriesData(data);

    const ro = new ResizeObserver(() => {
      chart.applyOptions({ width: container.clientWidth });
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      try {
        chart.remove();
      } catch (e) {}
    };
  }, []); // run once on mount

  // update data when prop changes
  useEffect(() => {
    if (!chartRef.current) return;
    // find first candlestick series
    // lightweight-charts does not guarantee API to get series, so recreate is safest
    const container = containerRef.current;
    if (!container) return;

    // remove and recreate chart to update data/colors reliably
    try {
      chartRef.current.remove();
    } catch (e) {}
    container.innerHTML = "";

    const chart = createChart(container, {
      width: container.clientWidth,
      height: 420,
      layout: { background: { color: "#0f1724" }, textColor: "#9CA3AF" },
      grid: { vertLines: { color: "#111827" }, horzLines: { color: "#111827" } },
      rightPriceScale: { visible: true },
      timeScale: { timeVisible: true, secondsVisible: false },
    });
    chartRef.current = chart;
    const candleSeries = chart.addCandlestickSeries({ upColor, downColor, borderVisible: true, wickUpColor: upColor, wickDownColor: downColor });

    const mapped = (data || [])
      .map(mapPoint)
      .filter((p) => {
        const okTime = p.time !== undefined && p.time !== null && (typeof p.time === "number" || typeof p.time === "string");
        const okNumbers = Number.isFinite(p.open) && Number.isFinite(p.high) && Number.isFinite(p.low) && Number.isFinite(p.close);
        return okTime && okNumbers;
      });
    candleSeries.setData(mapped);

    const ro = new ResizeObserver(() => {
      chart.applyOptions({ width: container.clientWidth });
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      try {
        chart.remove();
      } catch (e) {}
    };
  }, [data, upColor, downColor]);

  return (
    <div
      className={`bg-gradient-to-br from-gray-900 to-gray-800 p-6 rounded-xl shadow-2xl border border-gray-700`}
    >
      <div className="flex justify-between items-center mb-4">
        {/* <h3 className="text-xl font-bold text-white">{title}</h3> */}
        {onTimeframeChange && (
          <div className="flex flex-wrap gap-2">
            {[
              { value: null, label: "All Time" },
              { value: "1", label: "1H" },
              { value: "4", label: "4H" },
              { value: "6", label: "6H" },
              { value: "12", label: "12H" },
              { value: "24", label: "1D" },
              { value: "168", label: "1W" },
              { value: "720", label: "1M" },
            ].map(({ value, label }) => (
              <button
                key={value || "all"}
                onClick={() => onTimeframeChange(value)}
                className={`px-3 py-1 text-sm font-medium rounded-md transition-all duration-200 ${
                  timeframe === value
                    ? "bg-blue-600 text-white shadow-md"
                    : "bg-gray-700 text-gray-300 hover:bg-gray-600 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <div ref={containerRef} style={{ width: "100%", height: 420 }} />
      </div>
    </div>
  );
};

export default CandlestickChart;
