import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  ZAxis,
  Area,
  AreaChart,
  ComposedChart,
  ReferenceLine,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  BarChart3,
  ScatterChart as ScatterIcon,
  Activity,
} from "lucide-react";

const EnhancedChart = ({
  title,
  data,
  type,
  dataKey,
  color,
  timeframe,
  onTimeframeChange,
  histogramData,
  scatterData,
  trendData,
  seasonalData,
  correlationData,
}) => {
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    setAnimated(true);
  }, [data]);

  // zoom state: indices into source array
  const [zoomRange, setZoomRange] = useState({ start: 0, end: 0 });

  const containerRef = useRef(null);

  // Reset zoom when source data changes
  useEffect(() => {
    const src =
      (type === "scatter" && scatterData) ||
      (type === "histogram" && histogramData) ||
      (type === "trend" && trendData) ||
      (type === "seasonal" && seasonalData) ||
      (type === "candlestick" && data) ||
      data;
    const len = (src && src.length) || 0;
    setZoomRange({ start: 0, end: len });
  }, [data, scatterData, histogramData, trendData, seasonalData, type]);

  const getSourceData = () => {
    switch (type) {
      case "scatter":
        return scatterData || [];
      case "histogram":
        return histogramData || [];
      case "trend":
        return trendData || [];
      case "seasonal":
        return seasonalData || [];
      case "candlestick":
        return data || [];
      default:
        return data || [];
    }
  };

  const chartData = useMemo(() => {
    const src = getSourceData();
    const len = src.length;
    let start = Math.max(0, Math.min(zoomRange.start, len));
    let end = Math.max(0, Math.min(zoomRange.end, len));
    if (end <= start) {
      start = 0;
      end = len;
    }
    return src.slice(start, end);
  }, [data, scatterData, histogramData, trendData, seasonalData, zoomRange, type]);

  const handleWheel = (e) => {
    const src = getSourceData();
    if (!src || src.length === 0) return;
    // preventDefault may not work on passive listeners; native listener with passive:false attached below
    e.preventDefault?.();
    const len = src.length;
    const { start, end } = zoomRange;
    const windowSize = Math.max(5, (end - start) || len);
    const step = Math.max(1, Math.round(windowSize * 0.1)); // 10%
    if (e.deltaY > 0) {
      // zoom out
      const newStart = Math.max(0, start - step);
      const newEnd = Math.min(len, end + step);
      setZoomRange({ start: newStart, end: newEnd });
    } else {
      // zoom in centered
      const center = Math.floor((start + end) / 2);
      const newWindow = Math.max(5, windowSize - step);
      let newStart = Math.max(0, center - Math.floor(newWindow / 2));
      let newEnd = Math.min(len, newStart + newWindow);
      if (newEnd - newStart < newWindow) newStart = Math.max(0, newEnd - newWindow);
      setZoomRange({ start: newStart, end: newEnd });
    }
  };

  // Attach native wheel listener with passive: false to reliably prevent page scroll
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const listener = (ev) => {
      // call preventDefault to stop the page scrolling
      try {
        ev.preventDefault();
      } catch (err) {}
      handleWheel(ev);
    };
    el.addEventListener("wheel", listener, { passive: false });
    return () => el.removeEventListener("wheel", listener);
  }, [handleWheel]);

  const renderChart = () => {
    switch (type) {
      case "line":
        return (
          <ResponsiveContainer width="100%" height={500}>
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
            >
              <defs>
                <linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color} stopOpacity={0.8} />
                  <stop offset="95%" stopColor={color} stopOpacity={0.1} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis
                dataKey="timestamp"
                tickFormatter={(t) => new Date(t).toLocaleDateString("en-GB")}
                stroke="#9CA3AF"
                fontSize={12}
              />
              <YAxis stroke="#9CA3AF" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#1F2937",
                  border: "none",
                  borderRadius: "8px",
                  color: "#F9FAFB",
                }}
                labelFormatter={(label) => new Date(label).toLocaleString()}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey={dataKey}
                stroke={color}
                strokeWidth={3}
                dot={false}
                animationDuration={1500}
                animationEasing="ease-in-out"
              />
            </LineChart>
          </ResponsiveContainer>
        );
      case "scatter":
        return (
          <ResponsiveContainer width="100%" height={500}>
            <ScatterChart
              data={chartData}
              margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis
                type="number"
                dataKey="close"
                name="Price"
                unit="$"
                stroke="#9CA3AF"
                fontSize={12}
              />
              <YAxis
                type="number"
                dataKey="volume"
                name="Volume"
                stroke="#9CA3AF"
                fontSize={12}
              />
              <Tooltip
                cursor={{ strokeDasharray: "3 3" }}
                contentStyle={{
                  backgroundColor: "#1F2937",
                  border: "none",
                  borderRadius: "8px",
                  color: "#F9FAFB",
                }}
              />
              <Scatter
                name="Data"
                data={chartData}
                fill={color}
                animationDuration={1500}
                animationEasing="ease-in-out"
              />
            </ScatterChart>
          </ResponsiveContainer>
        );
      case "histogram":
        return (
          <ResponsiveContainer width="100%" height={500}>
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="priceRange" stroke="#9CA3AF" fontSize={12} />
              <YAxis stroke="#9CA3AF" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#1F2937",
                  border: "none",
                  borderRadius: "8px",
                  color: "#F9FAFB",
                }}
              />
              <Bar
                dataKey="count"
                fill={color}
                animationDuration={1500}
                animationEasing="ease-in-out"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        );
      case "trend":
        return (
          <ResponsiveContainer width="100%" height={500}>
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="time" stroke="#9CA3AF" fontSize={12} />
              <YAxis stroke="#9CA3AF" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#1F2937",
                  border: "none",
                  borderRadius: "8px",
                  color: "#F9FAFB",
                }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="original"
                stroke="#9CA3AF"
                dot={false}
                strokeWidth={2}
                animationDuration={1500}
                animationEasing="ease-in-out"
              />
              <Line
                type="monotone"
                dataKey="trend"
                stroke={color}
                strokeWidth={4}
                dot={false}
                animationDuration={1500}
                animationEasing="ease-in-out"
              />
            </LineChart>
          </ResponsiveContainer>
        );
      case "seasonal":
        return (
          <ResponsiveContainer width="100%" height={500}>
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="time" stroke="#9CA3AF" fontSize={12} />
              <YAxis stroke="#9CA3AF" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#1F2937",
                  border: "none",
                  borderRadius: "8px",
                  color: "#F9FAFB",
                }}
              />
              <Legend />
              <Area
                type="step"
                dataKey="seasonal"
                stroke={color}
                fill={color}
                fillOpacity={0.3}
                strokeWidth={3}
                animationDuration={1500}
                animationEasing="ease-in-out"
              />
            </AreaChart>
          </ResponsiveContainer>
        );
      case "candlestick":
        return (
          <ResponsiveContainer width="100%" height={500}>
            <ComposedChart
              data={chartData}
              margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis
                dataKey="timestamp"
                tickFormatter={(t) => new Date(t).toLocaleDateString("en-GB")}
                stroke="#9CA3AF"
                fontSize={12}
              />
              <YAxis stroke="#9CA3AF" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#1F2937",
                  border: "none",
                  borderRadius: "8px",
                  color: "#F9FAFB",
                }}
                labelFormatter={(label) => new Date(label).toLocaleString()}
                formatter={(value, name) => [
                  `${name}: ${value}`,
                  name === "open"
                    ? "Open"
                    : name === "high"
                    ? "High"
                    : name === "low"
                    ? "Low"
                    : "Close",
                ]}
              />
              <Legend />
              <Bar
                dataKey="high"
                fill="transparent"
                stroke="#00C853"
                strokeWidth={1}
              />
              <Bar
                dataKey="low"
                fill="transparent"
                stroke="#D32F2F"
                strokeWidth={1}
              />
              <Line
                type="monotone"
                dataKey="open"
                stroke="#00C853"
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="close"
                stroke="#D32F2F"
                strokeWidth={2}
                dot={false}
              />
              <ReferenceLine y={0} stroke="#9CA3AF" strokeDasharray="2 2" />
            </ComposedChart>
          </ResponsiveContainer>
        );
      default:
        return null;
    }
  };

  return (
    <div
      ref={containerRef}
      className={`bg-gradient-to-br from-gray-900 to-gray-800 p-6 rounded-xl shadow-2xl border border-gray-700 transform transition-all duration-500 ${
        animated ? "scale-100 opacity-100" : "scale-95 opacity-0"
      }`}
    >
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center space-x-3">
          {type === "line" && <Activity className="text-blue-400" size={24} />}
          {type === "scatter" && (
            <ScatterIcon className="text-purple-400" size={24} />
          )}
          {type === "histogram" && (
            <BarChart3 className="text-green-400" size={24} />
          )}
          {type === "trend" && (
            <TrendingUp className="text-orange-400" size={24} />
          )}
          {type === "seasonal" && (
            <TrendingDown className="text-pink-400" size={24} />
          )}
          <h3 className="text-xl font-bold text-white">{title}</h3>
        </div>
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
      <div className="relative">
        {renderChart()}
        <div className="absolute inset-0 bg-gradient-to-t from-gray-900/20 to-transparent pointer-events-none rounded-lg"></div>
      </div>
    </div>
  );
};

export default EnhancedChart;
