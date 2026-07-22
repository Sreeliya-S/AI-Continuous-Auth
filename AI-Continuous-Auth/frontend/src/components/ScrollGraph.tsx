import React from 'react';
import BehaviorChart from './BehaviorChart';

interface ScrollGraphProps {
  speedHistory: number[];
  pauseHistory: number[];
}

function ScrollGraph({ speedHistory, pauseHistory }: ScrollGraphProps) {
  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-sm font-medium text-dark-300 mb-2">Scroll Speed Over Time</h4>
        <div className="h-48">
          <BehaviorChart
            data={speedHistory}
            label="Speed (px/s)"
            color="#10b981"
            type="line"
            fill
          />
        </div>
      </div>
      <div>
        <h4 className="text-sm font-medium text-dark-300 mb-2">Pause Duration</h4>
        <div className="h-48">
          <BehaviorChart
            data={pauseHistory}
            label="Pause (s)"
            color="#ec4899"
            type="bar"
          />
        </div>
      </div>
    </div>
  );
}

export default ScrollGraph;
