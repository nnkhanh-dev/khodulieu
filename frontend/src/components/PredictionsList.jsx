import React from "react";

const PredictionsList = ({
  predictions = [],
  highlightSymbol,
  loading = false,
}) => {
  if (loading)
    return <p className="text-sm text-gray-500">Loading predictions...</p>;
  if (!predictions || predictions.length === 0) {
    return <p className="text-sm text-gray-500">No predictions available.</p>;
  }

  return (
    <div className="overflow-x-auto bg-white p-4 rounded-lg shadow-sm border border-gray-100">
      <h3 className="font-semibold mb-3">Latest Predictions</h3>
      <table className="min-w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-gray-500 border-b">
            <th className="py-2 px-3">Symbol</th>
            <th className="py-2 px-3">Current</th>
            <th className="py-2 px-3">Prediction</th>
            <th className="py-2 px-3">Direction</th>
            <th className="py-2 px-3">Confidence</th>
            <th className="py-2 px-3">Target Time</th>
            <th className="py-2 px-3">Model</th>
          </tr>
        </thead>
        <tbody>
          {predictions.map((p) => {
            const isActive = highlightSymbol === p.symbol;
            return (
              <tr
                key={p.symbol}
                className={`${isActive ? "bg-blue-50" : ""} border-b`}
              >
                <td className="py-2 px-3 font-semibold">{p.symbol}</td>
                <td className="py-2 px-3">
                  {typeof p.current_price === "number"
                    ? p.current_price.toLocaleString()
                    : p.current_price}
                </td>
                <td className="py-2 px-3">
                  {typeof p.predicted_price === "number"
                    ? p.predicted_price.toLocaleString()
                    : p.predicted_price}
                </td>
                <td className="py-2 px-3">{p.predicted_direction}</td>
                <td className="py-2 px-3">{p.confidence}</td>
                <td className="py-2 px-3">
                  {p.target_time
                    ? new Date(p.target_time).toLocaleString()
                    : ""}
                </td>
                <td className="py-2 px-3">{p.model_name}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default PredictionsList;
