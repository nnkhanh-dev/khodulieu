import React from 'react';

const CorrelationMatrix = ({ data }) => {
  if (!data || data.length === 0) return <p>Loading Matrix...</p>;
  
  // Lấy danh sách các biến duy nhất (Close, Volume, RSI...)
  const variables = [...new Set(data.map(d => d.x))];
  const gridSize = variables.length;

  return (
    <div className="overflow-x-auto">
      <div className="grid gap-1" style={{ gridTemplateColumns: `50px repeat(${gridSize}, 1fr)` }}>
        {/* Header Row */}
        <div className="h-12"></div>
        {variables.map(v => (
          <div key={v} className="h-12 flex items-center justify-center font-bold text-xs bg-gray-100">{v}</div>
        ))}

        {/* Data Rows */}
        {variables.map(y => (
          <React.Fragment key={y}>
            <div className="h-12 flex items-center justify-center font-bold text-xs bg-gray-100">{y}</div>
            {variables.map(x => {
              const item = data.find(d => d.x === x && d.y === y);
              const val = item ? item.value : 0;
              // Màu sắc dựa trên giá trị: -1 (Đỏ) -> 0 (Trắng) -> 1 (Xanh)
              const bg = val > 0 ? `rgba(59, 130, 246, ${val})` : `rgba(239, 68, 68, ${Math.abs(val)})`;
              return (
                <div key={`${x}-${y}`} className="h-12 flex items-center justify-center text-sm border border-gray-50" style={{ backgroundColor: bg }}>
                  {val}
                </div>
              );
            })}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

export default CorrelationMatrix;
