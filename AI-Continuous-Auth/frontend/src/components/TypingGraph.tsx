import React from 'react';
import BehaviorChart from './BehaviorChart';

interface TypingGraphProps {
  speedHistory: number[];
  holdTimeHistory: number[];
}

function TypingGraph({ speedHistory, holdTimeHistory }: TypingGraphProps) {
  const getColor = (value: number, avg: number): string => {
    const ratio = Math.abs(value - avg) / (avg || 1);
    if (ratio > 0.3) return '#ef4444';
    if (ratio > 0.15) return '#eab308';
    return '#22c55e';
  };

  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-sm font-medium text-dark-300 mb-2">Typing Speed Over Time</h4>
        <div className="h-48">
          <BehaviorChart
            data={speedHistory}
            label="WPM"
            color="#3b82f6"
            type="line"
            fill
          />
        </div>
      </div>
      <div>
        <h4 className="text-sm font-medium text-dark-300 mb-2">Hold Time Distribution</h4>
        <div className="h-48">
          <BehaviorChart
            data={holdTimeHistory}
            label="Hold Time (ms)"
            color="#8b5cf6"
            type="bar"
          />
        </div>
      </div>
    </div>
  );
}

export default TypingGraph;
