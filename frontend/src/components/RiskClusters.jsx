import React from "react";
import {
  AlertTriangle,
  Shield,
  TrendingUp,
  TrendingDown,
  Activity,
  Info,
} from "lucide-react";

const RiskClusters = ({ clusters, currentSymbol }) => {
  // Loading State đẹp hơn với hiệu ứng Pulse
  if (!clusters || clusters.length === 0) {
    return (
      <div className="h-full bg-slate-900/90 p-6 rounded-2xl shadow-xl border border-slate-700/50 backdrop-blur-md flex flex-col justify-center items-center text-center animate-pulse">
        <Activity className="text-blue-500 mb-3 animate-spin-slow" size={32} />
        <h3 className="text-xl font-bold text-slate-200 mb-2">
          Analyzing Market Risk
        </h3>
        <div className="text-slate-400 text-sm">
          Processing volatility clusters...
        </div>
      </div>
    );
  }

  // Helper định nghĩa màu sắc và style dựa trên Risk Level
  const getRiskStyles = (clusterName) => {
    if (clusterName.includes("High Risk"))
      return {
        bg: "bg-red-500/10",
        text: "text-red-400",
        border: "border-red-500/20",
        icon: <AlertTriangle size={16} />,
        label: "High Volatility",
        gradient: "from-red-900/40 to-slate-900",
        ring: "ring-red-500/30",
      };
    if (clusterName.includes("Medium Risk"))
      return {
        bg: "bg-amber-500/10",
        text: "text-amber-400",
        border: "border-amber-500/20",
        icon: <TrendingUp size={16} />,
        label: "Medium Risk",
        gradient: "from-amber-900/40 to-slate-900",
        ring: "ring-amber-500/30",
      };
    if (clusterName.includes("Low Risk"))
      return {
        bg: "bg-emerald-500/10",
        text: "text-emerald-400",
        border: "border-emerald-500/20",
        icon: <Shield size={16} />,
        label: "Stable / Low Risk",
        gradient: "from-emerald-900/40 to-slate-900",
        ring: "ring-emerald-500/30",
      };
    return {
      bg: "bg-slate-700/30",
      text: "text-slate-400",
      border: "border-slate-600/30",
      icon: <TrendingDown size={16} />,
      label: "Unknown",
      gradient: "from-slate-800 to-slate-900",
      ring: "ring-slate-500/30",
    };
  };

  const getCurrentSymbolRisk = () => {
    return clusters.find((cluster) =>
      cluster.symbols_list.split(",").includes(currentSymbol)
    );
  };

  const currentSymbolRisk = getCurrentSymbolRisk();
  const currentStyles = currentSymbolRisk
    ? getRiskStyles(currentSymbolRisk.cluster_name)
    : null;

  return (
    <div className="flex flex-col h-full w-full bg-slate-950 rounded-2xl shadow-2xl border border-slate-800 overflow-hidden relative">
      {/* Background Decor - Hiệu ứng Glow nhẹ phía sau */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 rounded-full blur-3xl -z-10 pointer-events-none"></div>

      {/* --- HEADER --- */}
      <div className="p-5 border-b border-slate-800 flex justify-between items-center bg-slate-900/50 backdrop-blur-sm">
        <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
          <Activity className="text-blue-500" size={20} />
          Risk Analysis
        </h3>
        <span className="text-xs font-mono text-slate-500 px-2 py-1 bg-slate-900 rounded border border-slate-800">
          AI MODEL ANALYSIS
        </span>
      </div>

      <div className="p-5 flex-1 overflow-y-auto custom-scrollbar space-y-6">
        {/* --- SECTION 1: CURRENT SYMBOL HIGHLIGHT (HERO) --- */}
        {currentSymbolRisk && currentStyles && (
          <div
            className={`relative overflow-hidden rounded-xl border ${currentStyles.border} bg-gradient-to-br ${currentStyles.gradient} p-5 shadow-lg group`}
          >
            {/* Hover Glow Effect */}
            <div
              className={`absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-r ${currentStyles.bg} via-transparent to-transparent pointer-events-none`}
            ></div>

            <div className="relative z-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <div className="text-slate-400 text-xs font-medium uppercase tracking-wider mb-1">
                  Current Focus
                </div>
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl font-black text-white tracking-tight">
                    {currentSymbol}
                  </span>
                  <div
                    className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${currentStyles.border} ${currentStyles.bg} ${currentStyles.text}`}
                  >
                    {currentStyles.icon}
                    <span>{currentStyles.label}</span>
                  </div>
                </div>
              </div>

              <div className="text-right sm:text-left">
                <p className="text-slate-300 text-sm max-w-xs leading-relaxed">
                  {currentSymbolRisk.cluster_name.includes("High Risk") &&
                    "⚠️ Asset displays high volatility. Strict stop-loss recommended."}
                  {currentSymbolRisk.cluster_name.includes("Medium Risk") &&
                    "📈 Moderate fluctuations detected. Monitor key levels."}
                  {currentSymbolRisk.cluster_name.includes("Low Risk") &&
                    "🛡️ Asset is showing stable price action. Suitable for holding."}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* --- SECTION 2: CLUSTER GRID --- */}
        <div>
          <h4 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
            Market Clusters
            <span className="h-px flex-1 bg-slate-800"></span>
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {clusters.map((cluster, index) => {
              const style = getRiskStyles(cluster.cluster_name);
              const symbols = cluster.symbols_list.split(",");

              return (
                <div
                  key={index}
                  className="group relative bg-slate-900/50 hover:bg-slate-800/80 rounded-xl p-4 border border-slate-800 hover:border-slate-700 transition-all duration-300 hover:shadow-lg hover:-translate-y-1"
                >
                  {/* Header Card */}
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-bold ring-1 ring-inset ${style.ring} ${style.text} ${style.bg}`}
                    >
                      {style.icon}
                      <span>{cluster.cluster_name.split(" ")[0]}</span>
                    </div>
                    <span className="text-slate-500 text-xs font-mono bg-slate-950 px-1.5 py-0.5 rounded">
                      {symbols.length} pairs
                    </span>
                  </div>

                  {/* Symbol Tags */}
                  <div className="flex flex-wrap gap-1.5">
                    {symbols.slice(0, 5).map((symbol, idx) => (
                      <span
                        key={idx}
                        className={`px-2 py-0.5 text-[10px] font-medium rounded cursor-default transition-colors ${
                          symbol === currentSymbol
                            ? "bg-blue-600 text-white shadow-blue-500/20 shadow-md ring-1 ring-blue-400"
                            : "bg-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-700 border border-slate-700"
                        }`}
                      >
                        {symbol}
                      </span>
                    ))}
                    {symbols.length > 5 && (
                      <span className="px-1.5 py-0.5 text-[10px] text-slate-500 bg-slate-900 rounded border border-slate-800">
                        +{symbols.length - 5}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* --- FOOTER: RECOMMENDATIONS --- */}
      <div className="p-4 bg-slate-900 border-t border-slate-800 text-xs text-slate-400">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Info size={14} className="text-blue-500" />
            <span className="font-semibold text-slate-300">Strategy:</span>
          </div>
          <div className="flex gap-4">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
              <span className="text-slate-300">
                High: <span className="text-slate-500">Scalp / Short</span>
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              <span className="text-slate-300">
                Med: <span className="text-slate-500">Swing</span>
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="text-slate-300">
                Low: <span className="text-slate-500">Hold</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RiskClusters;
