import React from "react";
import { TrendingUp, TrendingDown, Activity, BarChart3 } from "lucide-react";

const MarketStats = ({ stats }) => {
  if (!stats) {
    return (
      <div className="bg-gradient-to-br from-gray-900 to-gray-800 p-6 rounded-xl shadow-2xl border border-gray-700">
        <h3 className="text-xl font-bold text-white mb-4">Market Statistics</h3>
        <div className="text-gray-400">Loading...</div>
      </div>
    );
  }

  const formatNumber = (num) => {
    if (num >= 1e9) return (num / 1e9).toFixed(2) + "B";
    if (num >= 1e6) return (num / 1e6).toFixed(2) + "M";
    if (num >= 1e3) return (num / 1e3).toFixed(2) + "K";
    return num.toFixed(2);
  };

  return (
    <div className="bg-gradient-to-br from-gray-900 to-gray-800 p-4 rounded-xl shadow-2xl border border-gray-700 h-full">
      <h3 className="text-lg font-bold text-white mb-4 flex items-center">
        <BarChart3 className="mr-2" size={20} />
        Market Statistics
      </h3>

      <div className="space-y-3">
        <div className="flex justify-between items-center p-2 bg-gray-800 rounded-lg">
          <span className="text-gray-300 text-sm">Price</span>
          <span className="text-white font-semibold text-sm">
            ${stats.current_price}
          </span>
        </div>

        <div className="flex justify-between items-center p-2 bg-gray-800 rounded-lg">
          <span className="text-gray-300 text-sm">24h Change</span>
          <div className="flex items-center">
            {stats.price_change_24h >= 0 ? (
              <TrendingUp className="text-green-400 mr-1" size={14} />
            ) : (
              <TrendingDown className="text-red-400 mr-1" size={14} />
            )}
            <span
              className={`font-semibold text-sm ${
                stats.price_change_24h >= 0 ? "text-green-400" : "text-red-400"
              }`}
            >
              {stats.price_change_24h >= 0 ? "+" : ""}
              {stats.price_change_24h}%
            </span>
          </div>
        </div>

        <div className="flex justify-between items-center p-2 bg-gray-800 rounded-lg">
          <span className="text-gray-300 text-sm">Volatility</span>
          <span className="text-white font-semibold text-sm">
            {stats.volatility_percent}%
          </span>
        </div>

        <div className="flex justify-between items-center p-2 bg-gray-800 rounded-lg">
          <span className="text-gray-300 text-sm">Avg Volume</span>
          <span className="text-white font-semibold text-sm">
            {formatNumber(stats.average_volume)}
          </span>
        </div>

        <div className="flex justify-between items-center p-2 bg-gray-800 rounded-lg">
          <span className="text-gray-300 text-sm">Market Cap</span>
          <span className="text-white font-semibold text-sm">
            ${formatNumber(stats.estimated_market_cap)}
          </span>
        </div>

        {stats.average_rsi && (
          <div className="flex justify-between items-center p-2 bg-gray-800 rounded-lg">
            <span className="text-gray-300 text-sm">Avg RSI</span>
            <span className="text-white font-semibold text-sm">
              {stats.average_rsi}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default MarketStats;
