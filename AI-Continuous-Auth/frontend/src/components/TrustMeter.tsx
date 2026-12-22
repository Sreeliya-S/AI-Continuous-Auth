import React, { useEffect, useRef, useState } from 'react';
import { chartPalette, useTheme } from '../context/ThemeContext';

interface TrustMeterProps {
  score: number;
  size?: number;
}

function TrustMeter({ score, size = 200 }: TrustMeterProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [animatedScore, setAnimatedScore] = useState(0);
  const palette = chartPalette(useTheme().theme);

  useEffect(() => {
    let start = 0;
    const duration = 1000;
    const startTime = performance.now();
    const startScore = animatedScore;

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startScore + (score - startScore) * eased;
      setAnimatedScore(current);

      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);
  }, [score]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const centerX = size / 2;
    const centerY = size / 2;
    const radius = size / 2 - 20;
    const lineWidth = 12;

    ctx.clearRect(0, 0, size, size);

    // Background arc
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0.75 * Math.PI, 2.25 * Math.PI);
    ctx.strokeStyle = palette.track;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Progress arc
    const angle = (animatedScore / 100) * 1.5 * Math.PI;
    const startAngle = 0.75 * Math.PI;
    const endAngle = startAngle + angle;

    let gradient;
    if (animatedScore < 50) {
      gradient = ctx.createLinearGradient(0, 0, size, size);
      gradient.addColorStop(0, '#ef4444');
      gradient.addColorStop(1, '#f97316');
    } else if (animatedScore < 70) {
      gradient = ctx.createLinearGradient(0, 0, size, size);
      gradient.addColorStop(0, '#f97316');
      gradient.addColorStop(1, '#eab308');
    } else {
      gradient = ctx.createLinearGradient(0, 0, size, size);
      gradient.addColorStop(0, '#22c55e');
      gradient.addColorStop(1, '#3b82f6');
    }

    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, startAngle, endAngle);
    ctx.strokeStyle = gradient;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Glow effect
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, startAngle, endAngle);
    ctx.strokeStyle = gradient;
    ctx.lineWidth = lineWidth + 8;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.15;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Center text
    ctx.fillStyle = palette.text;
    ctx.font = `bold ${size / 5}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(animatedScore)}%`, centerX, centerY - 10);

    ctx.fillStyle = palette.muted;
    ctx.font = `${size / 16}px Inter, sans-serif`;
    let label = 'LOW TRUST';
    let labelColor = '#ef4444';
    if (animatedScore >= 70) {
      label = 'HIGH TRUST';
      labelColor = '#22c55e';
    } else if (animatedScore >= 50) {
      label = 'MEDIUM TRUST';
      labelColor = '#eab308';
    } else if (animatedScore < 30) {
      label = 'CRITICAL';
      labelColor = '#ef4444';
    } else {
      label = 'LOW TRUST';
      labelColor = '#f97316';
    }
    ctx.fillStyle = labelColor;
    ctx.fillText(label, centerX, centerY + 20);
  }, [animatedScore, size, palette.track, palette.text, palette.muted]);

  return (
    <div className="flex flex-col items-center">
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        className="drop-shadow-lg"
      />
    </div>
  );
}

export default TrustMeter;
