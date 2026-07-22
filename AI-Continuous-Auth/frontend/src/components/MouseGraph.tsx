import React from 'react';
import BehaviorChart from './BehaviorChart';

interface MouseGraphProps {
  speedHistory: number[];
  clickHistory: number[];
}

function MouseGraph({ speedHistory, clickHistory }: MouseGraphProps) {
  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-sm font-medium text-dark-300 mb-2">Mouse Speed Over Time</h4>
        <div className="h-48">
          <BehaviorChart
            data={speedHistory}
            label="Speed (px/s)"
            color="#06b6d4"
            type="line"
            fill
          />
        </div>
      </div>
      <div>
        <h4 className="text-sm font-medium text-dark-300 mb-2">Click Duration Pattern</h4>
        <div className="h-48">
          <BehaviorChart
            data={clickHistory}
            label="Click Duration (ms)"
            color="#f59e0b"
            type="bar"
          />
        </div>
      </div>
    </div>
  );
}

export default MouseGraph;
