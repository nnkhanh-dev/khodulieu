import axiosClient from "../api/axiosClient";

const marketService = {
  // 1. Get historical data (Line/Scatter chart)
  getHistory: (symbol, limit = 300, timeframe = null) => {
    const params = { limit };
    if (timeframe) {
      params.timeframe = timeframe;
    }
    return axiosClient.get(`/market/${symbol}`, { params });
  },

  // 1.x Get resampled data by period_hours (1,4,6,12,168,720)
  // Implement client-side resampling because backend doesn't provide hourly aggregation endpoint.
  getResampled: async (symbol, periodHours = 1, limit = 300) => {
    if (!periodHours) {
      // fall back to raw history
      return axiosClient.get(`/market/${symbol}`, { params: { limit } });
    }

    // Fetch a larger window to ensure we have enough points to aggregate into requested buckets.
    const fetchLimit = Math.min(5000, Math.max(limit * Math.ceil(periodHours || 1), 500));
    const raw = await axiosClient.get(`/market/${symbol}`, { params: { limit: fetchLimit } });
    if (!Array.isArray(raw)) return raw;

    const bucketMsSize = periodHours * 3600 * 1000;
    const buckets = new Map();

    for (const row of raw) {
      const t = new Date(row.timestamp).getTime();
      const bucketKey = Math.floor(t / bucketMsSize) * bucketMsSize;
      let b = buckets.get(bucketKey);
      if (!b) {
        b = {
          timestamp: new Date(bucketKey).toISOString(),
          open: row.open,
          high: row.high ?? row.close,
          low: row.low ?? row.close,
          close: row.close,
          volume: Number(row.volume) || 0,
          _firstTs: t,
          _lastTs: t,
        };
        buckets.set(bucketKey, b);
        continue;
      }

      // update high/low
      b.high = Math.max(b.high, row.high ?? row.close);
      b.low = Math.min(b.low, row.low ?? row.close);
      // open should be the earliest timestamp in bucket
      if (t < b._firstTs) {
        b._firstTs = t;
        b.open = row.open;
      }
      // close should be the latest timestamp in bucket
      if (t >= b._lastTs) {
        b._lastTs = t;
        b.close = row.close;
      }
      b.volume = (Number(b.volume) || 0) + (Number(row.volume) || 0);
    }

    const result = Array.from(buckets.values())
      .map((b) => ({ timestamp: b.timestamp, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume }))
      .sort((a, z) => new Date(a.timestamp) - new Date(z.timestamp));

    return result.slice(-limit);
  },

  // 2. Get Trend & Seasonal
  getTrendAnalysis: (symbol, timeframe = "D") => {
    return axiosClient.get(`/analytics/trend/${symbol}`, {
      params: { timeframe },
    });
  },

  // 3. Get Correlation Matrix
  getCorrelation: (symbol) => {
    return axiosClient.get(`/analytics/correlation/${symbol}`);
  },

  // 4. Get Price Predictions
  getPredictions: async () => {
    const response = await axiosClient.get("/predictions/latest");
    console.log("Predictions response:", response);
    return response;
  },

  // 5. Get Market Classification
  getAnalysis: () => {
    return axiosClient.get("/analysis/latest");
  },

  // 6. Get Clusters
  getClusters: () => {
    return axiosClient.get("/clusters/latest");
  },

  // 7. Get additional market statistics
  getMarketStats: (symbol) => {
    return axiosClient.get(`/market/${symbol}/stats`);
  },

  getAllSymbols: () => {
    return axiosClient.get("/symbols");
  },
  // Trigger backend crawl (schedules background ingestion)
  triggerCrawl: () => {
    return axiosClient.post("/trigger/crawl");
  },
  // Trigger backend analysis (schedules analysis + clustering)
  triggerAnalyze: () => {
    return axiosClient.post("/trigger/analyze");
  },
  // Check endpoints to verify data presence
  checkMarketData: () => {
    return axiosClient.get("/check/marketdata");
  },
  checkAnalysis: () => {
    return axiosClient.get("/check/analysis");
  },
};

export default marketService;
