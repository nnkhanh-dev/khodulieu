import React, { useState, useEffect } from "react";
import marketService from "./services/marketService";
import StatCard from "./components/StatCard";
import CorrelationMatrix from "./components/CorrelationMatrix";
import PredictionsList from "./components/PredictionsList";
import EnhancedChart from "./components/EnhancedChart";
import CandlestickChart from "./components/CandlestickChart";
import MarketStats from "./components/MarketStats";
import RiskClusters from "./components/RiskClusters";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  Activity,
  TrendingUp,
  AlertTriangle,
  Thermometer,
  BarChart3,
  ScatterChart,
  TrendingDown,
} from "lucide-react";
// Moved StatCard and CorrelationMatrix into separate components

function App() {
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [symbols, setSymbols] = useState([]);
  const [history, setHistory] = useState([]); // Full data
  const [filteredHistoryLine, setFilteredHistoryLine] = useState([]); // Filtered data for Line Chart
  const [filteredHistoryScatter, setFilteredHistoryScatter] = useState([]); // Filtered data for Scatter Chart
  const [filteredHistoryHistogram, setFilteredHistoryHistogram] = useState([]); // Filtered data for Histogram
  const [trendData, setTrendData] = useState([]); // Data resampled by day
  const [trendDataMonthly, setTrendDataMonthly] = useState([]); // Data resampled by month
  const [correlation, setCorrelation] = useState([]);
  const [prediction, setPrediction] = useState(null);
  const [currentPrice, setCurrentPrice] = useState(null);
  const [allPredictions, setAllPredictions] = useState([]);
  const [rawPredRes, setRawPredRes] = useState(null);
  const [classification, setClassification] = useState(null);
  const [loading, setLoading] = useState(true);
  const [timeframeLine, setTimeframeLine] = useState(null); // Filter for Line Chart
  const [timeframeScatter, setTimeframeScatter] = useState(null); // Filter for Scatter Chart
  const [timeframeHistogram, setTimeframeHistogram] = useState(null); // Filter for Histogram
  const [timeframeTrend, setTimeframeTrend] = useState(null); // Filter for Trend Chart
  const [timeframeCandlestick, setTimeframeCandlestick] = useState(null); // Filter for Candlestick Chart
  const [filteredHistoryCandlestick, setFilteredHistoryCandlestick] = useState(
    []
  ); // Filtered data for Candlestick Chart
  const [timeframeSeasonal, setTimeframeSeasonal] = useState(null); // Filter for Seasonal Chart
  const [filteredHistorySeasonal, setFilteredHistorySeasonal] = useState([]); // Filtered data for Seasonal Chart
  const [filteredHistoryTrend, setFilteredHistoryTrend] = useState([]); // Filtered data for Trend Chart
  const [marketStats, setMarketStats] = useState(null); // Additional market statistics
  const [clusters, setClusters] = useState([]); // Risk clustering data
  const [crawlLoading, setCrawlLoading] = useState(false);
  const [crawlMsg, setCrawlMsg] = useState(null);
  const [analyzeLoading, setAnalyzeLoading] = useState(false);
  const [analyzeMsg, setAnalyzeMsg] = useState(null);

  // Function to fetch data
  const fetchData = async () => {
    setLoading(true);
    try {
      // 1. Get full historical data
      const histRes = await marketService.getHistory(symbol, 200);
      setHistory(histRes);

      // 2. Get Trend & Seasonal data (Resampling by day)
      const trendRes = await marketService.getTrendAnalysis(symbol, "D");
      setTrendData(trendRes);

      // 3. Get Trend & Seasonal data (Resampling by month) from database-api
      try {
        const trendResMonthly = await marketService.getTrendAnalysis(
          symbol,
          "M"
        );
        if (trendResMonthly && !trendResMonthly.error) {
          setTrendDataMonthly(trendResMonthly);
        } else {
          setTrendDataMonthly([]);
        }
      } catch (error) {
        console.error("Error fetching monthly trend data:", error);
        setTrendDataMonthly([]);
      }

      // 4. Get Correlation Matrix
      const corrRes = await marketService.getCorrelation(symbol);
      setCorrelation(corrRes);

      // 5. Get latest predictions (full list)
      const predRes = await marketService.getPredictions();
      // Log raw response for debugging if structure is unexpected
      console.debug("predRes (raw):", predRes);
      setRawPredRes(predRes);

      // Normalize possible response shapes:
      // - Array (expected): [...]
      // - { data: [...] } (if axios response wasn't unwrapped)
      // - { predictions: [...] } or other wrapper
      let preds = [];
      if (Array.isArray(predRes)) preds = predRes;
      else if (predRes && Array.isArray(predRes.data)) preds = predRes.data;
      else if (predRes && Array.isArray(predRes.predictions))
        preds = predRes.predictions;
      else if (predRes && typeof predRes === "object") {
        // Try to extract array-like values
        const vals = Object.values(predRes).find((v) => Array.isArray(v));
        if (Array.isArray(vals)) preds = vals;
      }

      setAllPredictions(preds);
      const myPred = preds.find((p) => p.symbol === symbol) || null;
      setPrediction(myPred);

      // 6. Get Classification (Trend, Risk)
      const anaRes = await marketService.getAnalysis();
      const myAna = Array.isArray(anaRes)
        ? anaRes.find((a) => a.symbol === symbol)
        : null;
      setClassification(myAna);

      // 7. Get additional market statistics
      try {
        const statsRes = await marketService.getMarketStats(symbol);
        setCurrentPrice(statsRes.current_price);
        setMarketStats(statsRes);
      } catch (error) {
        console.error("Error fetching market stats:", error);
        setMarketStats(null);
      }

      // 8. Get risk clustering data
      try {
        const clustersRes = await marketService.getClusters();
        setClusters(clustersRes);
      } catch (error) {
        console.error("Error fetching clusters:", error);
        setClusters([]);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      // If server returned an error body, store it for debugging UI
      const serverBody =
        error?.response?.data ?? error?.message ?? String(error);
      setRawPredRes(serverBody);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 60000); // Refresh every 1 minute
    return () => clearInterval(interval);
  }, [symbol]);

  // Fetch filtered data for Line Chart when timeframeLine changes
  useEffect(() => {
    const fetchFilteredData = async () => {
      try {
        if (timeframeLine) {
          const period = Number(timeframeLine);
          const filteredRes = await marketService.getResampled(
            symbol,
            period,
            200
          );
          setFilteredHistoryLine(filteredRes);
        } else {
          // If no filter, use full data
          setFilteredHistoryLine([]);
        }
      } catch (error) {
        console.error("Error fetching filtered data for Line Chart:", error);
      }
    };
    fetchFilteredData();
  }, [timeframeLine, symbol]);

  // Fetch filtered data for Scatter Chart when timeframeScatter changes
  useEffect(() => {
    const fetchFilteredData = async () => {
      try {
        if (timeframeScatter) {
          const period = Number(timeframeScatter);
          const filteredRes = await marketService.getResampled(
            symbol,
            period,
            200
          );
          setFilteredHistoryScatter(filteredRes);
        } else {
          // If no filter, use full data
          setFilteredHistoryScatter([]);
        }
      } catch (error) {
        console.error("Error fetching filtered data for Scatter Chart:", error);
      }
    };
    fetchFilteredData();
  }, [timeframeScatter, symbol]);

  // Fetch filtered data for Histogram when timeframeHistogram changes
  useEffect(() => {
    const fetchFilteredData = async () => {
      try {
        if (timeframeHistogram) {
          const period = Number(timeframeHistogram);
          const filteredRes = await marketService.getResampled(
            symbol,
            period,
            300
          );
          setFilteredHistoryHistogram(filteredRes);
        } else {
          // If no filter, use full data
          setFilteredHistoryHistogram([]);
        }
      } catch (error) {
        console.error("Error fetching filtered data for Histogram:", error);
      }
    };
    fetchFilteredData();
  }, [timeframeHistogram, symbol]);

  // Fetch filtered data for Candlestick Chart when timeframeCandlestick changes
  useEffect(() => {
    const fetchFilteredData = async () => {
      try {
        if (timeframeCandlestick) {
          const period = Number(timeframeCandlestick);
          const filteredRes = await marketService.getResampled(
            symbol,
            period,
            300
          );
          setFilteredHistoryCandlestick(filteredRes);
        } else {
          // If no filter, use full data
          setFilteredHistoryCandlestick([]);
        }
      } catch (error) {
        console.error(
          "Error fetching filtered data for Candlestick Chart:",
          error
        );
      }
    };
    fetchFilteredData();
  }, [timeframeCandlestick, symbol]);

  // Fetch filtered data for Trend Chart when timeframeTrend changes
  useEffect(() => {
    const fetchFilteredData = async () => {
      try {
        if (timeframeTrend) {
          // Map numeric period to trend API timeframe (D,W,M)
          const mapToTF = (p) => {
            const n = Number(p);
            if (n === 168) return "W"; // 7 days -> week
            if (n === 720) return "M"; // 30 days -> month
            return "D"; // default to daily for 1,4,6,12,24
          };
          const tf = mapToTF(timeframeTrend);
          const filteredRes = await marketService.getTrendAnalysis(symbol, tf);
          setFilteredHistoryTrend(
            filteredRes && !filteredRes.error ? filteredRes : []
          );
        } else {
          // If no filter, clear filtered trend so component uses original trendData
          setFilteredHistoryTrend([]);
        }
      } catch (error) {
        console.error("Error fetching filtered data for Trend Chart:", error);
        setFilteredHistoryTrend([]);
      }
    };
    fetchFilteredData();
  }, [timeframeTrend, symbol]);

  // Fetch filtered data for Seasonal Chart when timeframeSeasonal changes
  useEffect(() => {
    const fetchFilteredData = async () => {
      try {
        if (timeframeSeasonal) {
          const mapToTF = (p) => {
            const n = Number(p);
            if (n === 168) return "W";
            if (n === 720) return "M";
            return "D";
          };
          const tf = mapToTF(timeframeSeasonal);
          const filteredRes = await marketService.getTrendAnalysis(symbol, tf);
          setFilteredHistorySeasonal(
            filteredRes && !filteredRes.error ? filteredRes : []
          );
        } else {
          // If no filter, clear filtered seasonal so component uses original seasonal data
          setFilteredHistorySeasonal([]);
        }
      } catch (error) {
        console.error(
          "Error fetching filtered data for Seasonal Chart:",
          error
        );
        setFilteredHistorySeasonal([]);
      }
    };
    fetchFilteredData();
  }, [timeframeSeasonal, symbol]);

  // Load available symbols once on mount
  useEffect(() => {
    let mounted = true;
    const loadSymbols = async () => {
      try {
        const res = await marketService.getAllSymbols();
        if (!mounted) return;
        setSymbols(Array.isArray(res) ? res : []);
      } catch (err) {
        console.error("Error loading symbols:", err);
      }
    };
    loadSymbols();
    return () => {
      mounted = false;
    };
  }, []);

  // Prepare Histogram data (Price distribution) - use filteredHistoryHistogram if available, otherwise use history
  const histogramData = (
    filteredHistoryHistogram.length > 0 ? filteredHistoryHistogram : history
  )
    .map((h) => ({
      priceRange: Math.floor(h.close / 100) * 100, // Price binning
      count: 1,
    }))
    .reduce((acc, curr) => {
      const existing = acc.find((a) => a.priceRange === curr.priceRange);
      if (existing) existing.count += 1;
      else acc.push(curr);
      return acc;
    }, [])
    .sort((a, b) => a.priceRange - b.priceRange);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20">
      {(crawlLoading || analyzeLoading) && (
        <div
          style={{ zIndex: 9999 }}
          className="fixed inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm"
        >
          <div className="rounded-xl bg-white/90 px-6 py-6 flex flex-col items-center shadow-2xl">
            <div className="w-16 h-16 border-4 border-t-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
            <div className="text-lg font-semibold text-gray-800">
              {crawlLoading
                ? crawlMsg || "Crawling data..."
                : analyzeLoading
                ? analyzeMsg || "Running analysis..."
                : "Working..."}
            </div>
            <div className="text-sm text-gray-600 mt-2">
              Please wait — this may take a few minutes.
            </div>
          </div>
        </div>
      )}
      {/* HEADER - Premium Design */}
      <div className="bg-white/80 backdrop-blur-lg shadow-xl border-b border-white/20 sticky top-0 z-50">
        <div className="max-w-8xl mx-auto px-16 py-6">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg">
                <BarChart3 className="text-white" size={24} />
              </div>
              <div>
                <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-700 via-purple-600 to-indigo-700 bg-clip-text text-transparent">
                  PredictChain
                </h1>
                <p className="text-gray-600 text-sm font-medium">
                  Analysis and Prediction of Crypto Prices in the Next Hour
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-6">
              <div className="hidden md:flex items-center space-x-2 text-sm text-gray-600">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="font-medium">Live Data</span>
              </div>
              <div className="flex items-center space-x-3">
                <label className="text-sm font-semibold text-gray-700">
                  Trading Pair:
                </label>
                <select
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  className="px-4 py-2.5 bg-white border-2 border-gray-200 rounded-xl shadow-sm font-bold text-gray-800 hover:border-blue-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all duration-200 text-sm"
                >
                  {(symbols && symbols.length > 0
                    ? symbols
                    : ["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "DOGEUSDT"]
                  ).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  onClick={async () => {
                    try {
                      setCrawlLoading(true);
                      setCrawlMsg("Scheduling crawl...");
                      await marketService.triggerCrawl();

                      // Poll until market_data has rows
                      let attempts = 0;
                      const maxAttempts = 120; // ~6 minutes if interval 3s
                      const interval = 3000;

                      const poll = async () => {
                        attempts += 1;
                        try {
                          const res = await marketService.checkMarketData();
                          if (res && res.has_data) {
                            setCrawlMsg("Data available — reloading...");
                            setTimeout(() => window.location.reload(), 600);
                            return;
                          }
                        } catch (err) {
                          console.error("Check market data error:", err);
                        }
                        if (attempts >= maxAttempts) {
                          setCrawlMsg("Timed out waiting for market data.");
                          setCrawlLoading(false);
                          setTimeout(() => setCrawlMsg(null), 6000);
                          return;
                        }
                        setTimeout(poll, interval);
                      };

                      setCrawlMsg(
                        "Waiting for data... this may take a few minutes."
                      );
                      poll();
                    } catch (err) {
                      console.error("Crawl error:", err);
                      setCrawlMsg(
                        String(err?.response?.data || err?.message || err)
                      );
                      setCrawlLoading(false);
                      setTimeout(() => setCrawlMsg(null), 6000);
                    }
                  }}
                  className={`ml-3 px-3 py-2 rounded-lg text-sm font-semibold transition-colors duration-150 ${
                    crawlLoading
                      ? "bg-gray-300 text-gray-700 cursor-wait"
                      : "bg-rose-500 text-white hover:bg-rose-600"
                  }`}
                  disabled={crawlLoading}
                  title="Trigger background data crawl and wait until data is available"
                >
                  {crawlLoading ? "Crawling..." : "Crawl Data"}
                </button>
                {!(crawlLoading || analyzeLoading) && crawlMsg && (
                  <div className="ml-3 text-sm text-gray-600">{crawlMsg}</div>
                )}
                <button
                  onClick={async () => {
                    try {
                      setAnalyzeLoading(true);
                      setAnalyzeMsg("Scheduling analysis...");
                      await marketService.triggerAnalyze();

                      // Poll until analysis_results has rows
                      let attempts = 0;
                      const maxAttempts = 120;
                      const interval = 3000;

                      const poll = async () => {
                        attempts += 1;
                        try {
                          const res = await marketService.checkAnalysis();
                          if (res && res.has_data) {
                            setAnalyzeMsg("Analysis ready — reloading...");
                            setTimeout(() => window.location.reload(), 600);
                            return;
                          }
                        } catch (err) {
                          console.error("Check analysis error:", err);
                        }
                        if (attempts >= maxAttempts) {
                          setAnalyzeMsg(
                            "Timed out waiting for analysis results."
                          );
                          setAnalyzeLoading(false);
                          setTimeout(() => setAnalyzeMsg(null), 6000);
                          return;
                        }
                        setTimeout(poll, interval);
                      };

                      setAnalyzeMsg(
                        "Waiting for analysis results... this may take a few minutes."
                      );
                      poll();
                    } catch (err) {
                      console.error("Analyze error:", err);
                      setAnalyzeMsg(
                        String(err?.response?.data || err?.message || err)
                      );
                      setAnalyzeLoading(false);
                      setTimeout(() => setAnalyzeMsg(null), 6000);
                    }
                  }}
                  className={`ml-2 px-3 py-2 rounded-lg text-sm font-semibold transition-colors duration-150 ${
                    analyzeLoading
                      ? "bg-gray-300 text-gray-700 cursor-wait"
                      : "bg-emerald-500 text-white hover:bg-emerald-600"
                  }`}
                  disabled={analyzeLoading}
                  title="Trigger background analysis and clustering and wait until results are available"
                >
                  {analyzeLoading ? "Running..." : "Run Analysis"}
                </button>
                {!(crawlLoading || analyzeLoading) && analyzeMsg && (
                  <div className="ml-3 text-sm text-gray-600">{analyzeMsg}</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-8xl mx-auto px-16 py-10 space-y-12">
        {/* EXECUTIVE SUMMARY - Hero Section */}
        <section className="relative">
          <div className="absolute inset-0 bg-gradient-to-r from-blue-600/5 via-purple-600/5 to-indigo-600/5 rounded-3xl"></div>
          <div className="relative bg-white/60 backdrop-blur-sm rounded-3xl shadow-2xl p-10 border border-white/20">
            <div className="text-center mb-10">
              <h2 className="text-4xl font-bold text-gray-800 mb-3 flex items-center justify-center">
                <Activity className="mr-4 text-blue-600" size={36} />
                Market Summary for {symbol}
              </h2>
              <p className="text-gray-600 text-lg max-w-2xl mx-auto">
                Real-time market analysis and risk assessment based on
                analytical results
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-8">
              <div className="group">
                <StatCard
                  title="Current Price"
                  value={`$${
                    prediction?.current_price?.toLocaleString() || "---"
                  }`}
                  icon={Activity}
                  color="bg-gradient-to-br from-blue-500 to-blue-600"
                />
              </div>
              <div className="group">
                <StatCard
                  title="Next Hour Prediction (H+1)"
                  value={`$${
                    prediction?.predicted_price?.toLocaleString() || "---"
                  }`}
                  icon={TrendingUp}
                  color={
                    prediction?.predicted_direction === "UP"
                      ? "bg-gradient-to-br from-green-500 to-emerald-600"
                      : "bg-gradient-to-br from-red-500 to-rose-600"
                  }
                />
              </div>
              <div className="group">
                <StatCard
                  title="Market Sentiment"
                  value={prediction?.predicted_direction || "Analyzing..."}
                  icon={BarChart3}
                  color="bg-gradient-to-br from-purple-500 to-violet-600"
                />
              </div>
              <div className="group">
                <StatCard
                  title="Average Volume"
                  value={
                    typeof classification?.avg_volume === "number"
                      ? `$${classification.avg_volume.toLocaleString(
                          undefined,
                          {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          }
                        )}`
                      : "---"
                  }
                  icon={Thermometer}
                  color="bg-gradient-to-br from-orange-500 to-amber-600"
                />
              </div>
            </div>
          </div>
        </section>

        {/* CORE ANALYTICS - Primary Dashboard */}
        <section className="space-y-10">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-gray-800 mb-3 flex items-center justify-center">
              <TrendingDown className="mr-4 text-emerald-600" size={32} />
              Core Market Analysis
            </h2>
            <p className="text-gray-600 text-lg">
              Comprehensive market analysis with advanced visualization
            </p>
          </div>

          {/* PRICE PERFORMANCE MATRIX */}
          <div className="bg-white/70 backdrop-blur-sm rounded-3xl shadow-xl p-6 border border-white/30">
            <div className="flex items-center mb-8">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center mr-4">
                <TrendingUp className="text-white" size={20} />
              </div>
              <h3 className="text-2xl font-bold text-gray-800">
                Real-Time Price Trend - Line Chart
              </h3>
            </div>

            <div className="grid grid-cols-12 gap-8">
              <div className="col-span-12 lg:col-span-8">
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl p-2 border border-blue-100/50">
                  <EnhancedChart
                    title="Real-Time Price Trend"
                    data={
                      filteredHistoryLine.length > 0
                        ? filteredHistoryLine
                        : history
                    }
                    type="line"
                    dataKey="close"
                    color="#2563eb"
                    timeframe={timeframeLine}
                    onTimeframeChange={setTimeframeLine}
                  />
                </div>
              </div>
              <div className="col-span-12 lg:col-span-4">
                <div className="bg-gradient-to-br from-slate-50 to-gray-50 rounded-2xl p-2 border border-gray-100/50 h-full">
                  <MarketStats stats={marketStats} />
                </div>
              </div>
            </div>
          </div>

          {/* RISK INTELLIGENCE CENTER */}
          <div className="bg-white/70 backdrop-blur-sm rounded-3xl shadow-xl p-6 border border-white/30">
            <div className="flex items-center mb-8">
              <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-red-500 rounded-xl flex items-center justify-center mr-4">
                <AlertTriangle className="text-white" size={20} />
              </div>
              <h3 className="text-2xl font-bold text-gray-800">
                Volume vs Price Correlation – Scatter Chart
              </h3>
            </div>

            <div className="grid grid-cols-12 gap-8">
              <div className="col-span-7 bg-gradient-to-br from-orange-50 to-red-50 rounded-2xl p-2 border border-orange-100/50">
                <EnhancedChart
                  title="Volume vs Price Correlation Analysis"
                  data={
                    filteredHistoryScatter.length > 0
                      ? filteredHistoryScatter
                      : history
                  }
                  type="scatter"
                  scatterData={
                    filteredHistoryScatter.length > 0
                      ? filteredHistoryScatter
                      : history
                  }
                  color="#ea580c"
                  timeframe={timeframeScatter}
                  onTimeframeChange={setTimeframeScatter}
                />
              </div>
              <div className="col-span-5 bg-gradient-to-br from-slate-50 to-gray-50 rounded-2xl p-2 border border-gray-100/50">
                <RiskClusters clusters={clusters} currentSymbol={symbol} />
              </div>
            </div>
          </div>

          {/* MARKET DISTRIBUTION ANALYSIS */}
          <div className="bg-white/70 backdrop-blur-sm rounded-3xl shadow-xl p-6 border border-white/30">
            <div className="flex items-center mb-8">
              <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-blue-500 rounded-xl flex items-center justify-center mr-4">
                <BarChart3 className="text-white" size={20} />
              </div>
              <h3 className="text-2xl font-bold text-gray-800">
                Market Distribution Analysis
              </h3>
            </div>

            <div className="bg-gradient-to-br from-cyan-50 to-blue-50 rounded-2xl p-2 border border-cyan-100/50">
              <EnhancedChart
                title="Price Distribution & Frequency Analysis"
                data={histogramData}
                type="histogram"
                histogramData={histogramData}
                color="#0891b2"
                timeframe={timeframeHistogram}
                onTimeframeChange={setTimeframeHistogram}
              />
            </div>
          </div>
        </section>

        {/* ADVANCED ANALYTICS - Secondary Insights */}
        <section className="space-y-10">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-gray-800 mb-3 flex items-center justify-center">
              <TrendingUp className="mr-4 text-purple-600" size={32} />
              Advanced Analytics Suite
            </h2>
            <p className="text-gray-600 text-lg">
              Deep analysis with seasonal patterns and trends
            </p>
          </div>

          {/* TREND & SEASONAL INTELLIGENCE */}
          <div className="bg-white/70 backdrop-blur-sm rounded-3xl shadow-xl p-6 border border-white/30">
            <div className="flex items-center mb-8">
              <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center mr-4">
                <TrendingUp className="text-white" size={20} />
              </div>
              <h3 className="text-2xl font-bold text-gray-800">
                Trend & Seasonal Chart
              </h3>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 mb-8">
              <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-2xl p-2 border border-green-100/50">
                <EnhancedChart
                  title="Long-Term Trend Analysis"
                  data={
                    filteredHistoryTrend.length > 0
                      ? filteredHistoryTrend
                      : trendData
                  }
                  type="trend"
                  trendData={
                    filteredHistoryTrend.length > 0
                      ? filteredHistoryTrend
                      : trendData
                  }
                  color="#059669"
                  timeframe={timeframeTrend}
                  onTimeframeChange={setTimeframeTrend}
                />
              </div>
              <div className="bg-gradient-to-br from-orange-50 to-amber-50 rounded-2xl p-2 border border-orange-100/50">
                <EnhancedChart
                  title="Seasonal Pattern Recognition"
                  data={
                    filteredHistorySeasonal.length > 0
                      ? filteredHistorySeasonal
                      : trendData
                  }
                  type="seasonal"
                  seasonalData={
                    filteredHistorySeasonal.length > 0
                      ? filteredHistorySeasonal
                      : trendData
                  }
                  color="#d97706"
                  timeframe={timeframeSeasonal}
                  onTimeframeChange={setTimeframeSeasonal}
                />
              </div>
            </div>

            {/* Monthly Seasonal Insights */}
            {trendDataMonthly && trendDataMonthly.length > 0 && (
              <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-2xl p-2 border border-purple-100/50">
                <h4 className="text-xl font-bold text-gray-800 mb-6 flex items-center">
                  <Activity className="mr-3 text-purple-600" size={24} />
                  Monthly Seasonal Analysis
                </h4>
                <ResponsiveContainer width="100%" height={350}>
                  <LineChart data={trendDataMonthly}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#e5e7eb"
                      opacity={0.5}
                    />
                    <XAxis
                      dataKey="time"
                      stroke="#6b7280"
                      fontSize={12}
                      tickLine={false}
                    />
                    <YAxis stroke="#6b7280" fontSize={12} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "rgba(255, 255, 255, 0.95)",
                        border: "1px solid #e5e7eb",
                        borderRadius: "12px",
                        boxShadow: "0 10px 25px rgba(0,0,0,0.1)",
                        backdropFilter: "blur(10px)",
                      }}
                    />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="seasonal"
                      stroke="#9333ea"
                      strokeWidth={3}
                      dot={{ fill: "#9333ea", strokeWidth: 2, r: 4 }}
                      activeDot={{ r: 6, stroke: "#9333ea", strokeWidth: 2 }}
                      name="Monthly Seasonal Component"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* MARKET CORRELATION MATRIX */}
          <div className="bg-white/70 backdrop-blur-sm rounded-3xl shadow-xl p-6 border border-white/30">
            <div className="flex items-center mb-8">
              <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl flex items-center justify-center mr-4">
                <ScatterChart className="text-white" size={20} />
              </div>
              <h3 className="text-2xl font-bold text-gray-800">
                Market Correlation
              </h3>
            </div>

            <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-2xl p-2 border border-indigo-100/50">
              <CorrelationMatrix data={correlation} />
              <div className="mt-6 text-center">
                <p className="text-sm text-gray-600 mb-2">
                  <span className="inline-block w-4 h-4 bg-blue-600 rounded mr-2"></span>
                  Strong Positive Correlation
                  <span className="inline-block w-4 h-4 bg-red-600 rounded ml-4 mr-2"></span>
                  Strong Negative Correlation
                </p>
                <p className="text-xs text-gray-500 italic">
                  Correlation strength indicates market interdependence and risk
                  mitigation opportunities
                </p>
              </div>
            </div>
          </div>

          {/* TECHNICAL ANALYSIS SUITE */}
          <div className="bg-white/70 backdrop-blur-sm rounded-3xl shadow-xl p-6 border border-white/30">
            <div className="flex items-center mb-8">
              <div className="w-10 h-10 bg-gradient-to-br from-red-500 to-rose-500 rounded-xl flex items-center justify-center mr-4">
                <Activity className="text-white" size={20} />
              </div>
              <h3 className="text-2xl font-bold text-gray-800">
                Price Action Chart
              </h3>
            </div>

            <div className="bg-gradient-to-br from-red-50 to-rose-50 rounded-2xl p-2 border border-red-100/50">
              <CandlestickChart
                data={
                  filteredHistoryCandlestick.length > 0
                    ? filteredHistoryCandlestick
                    : history
                }
                upColor="#00C853"
                downColor="#D32F2F"
                timeframe={timeframeCandlestick}
                onTimeframeChange={setTimeframeCandlestick}
              />
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="text-center py-8 border-t border-gray-200/50">
          <p className="text-gray-500 text-sm">
            PredictChain AI © 2025 • Real-time data provided by advanced
            algorithms
          </p>
        </footer>
      </div>
    </div>
  );
}

export default App;
