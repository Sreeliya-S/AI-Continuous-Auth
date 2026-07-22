import { useEffect, useRef, useCallback } from 'react';
import { BehaviorCapture, KeyboardData, MouseData, ScrollData } from '../types';

const defaultKeyboardData: KeyboardData = {
  typing_speed: 0,
  hold_time: 0,
  flight_time: 0,
  digraph_time: 0,
  trigraph_time: 0,
  error_rate: 0,
  backspace_ratio: 0,
};

const defaultMouseData: MouseData = {
  speed: 0,
  acceleration: 0,
  click_duration: 0,
  cursor_curvature: 0,
  idle_time: 0,
  travel_distance: 0,
};

const defaultScrollData: ScrollData = {
  speed: 0,
  distance: 0,
  pause_duration: 0,
  frequency: 0,
};

export function useBehaviorTracker() {
  const keyDownTimes = useRef<Map<string, number>>(new Map());
  const keyPressTimes = useRef<number[]>([]);
  const keyErrors = useRef<number>(0);
  const keyBackspaces = useRef<number>(0);
  const totalKeys = useRef<number>(0);

  const mousePositions = useRef<{ x: number; y: number; time: number }[]>([]);
  const mouseClickStart = useRef<number | null>(null);
  const clickDurations = useRef<number[]>([]);
  const mouseSpeeds = useRef<number[]>([]);
  const mouseAccelerations = useRef<number[]>([]);
  const mouseDistances = useRef<number>(0);
  const lastMousePos = useRef<{ x: number; y: number } | null>(null);
  const lastMouseTime = useRef<number>(0);

  const scrollEvents = useRef<{ speed: number; distance: number; timestamp: number }[]>([]);
  const lastScrollPos = useRef<number>(0);
  const lastScrollTime = useRef<number>(0);

  const idleStart = useRef<number>(Date.now());
  const totalIdleTime = useRef<number>(0);

  const onKeyDown = useCallback((e: KeyboardEvent) => {
    idleStart.current = Date.now();
    const now = performance.now();
    keyDownTimes.current.set(e.key, now);

    if (e.key.length === 1 || e.key === ' ') {
      totalKeys.current++;
      keyPressTimes.current.push(now);
      if (keyPressTimes.current.length > 200) {
        keyPressTimes.current = keyPressTimes.current.slice(-100);
      }
    }

    if (e.key === 'Backspace') {
      keyBackspaces.current++;
    }

    if (e.key.length === 1 && /[A-Za-z]/.test(e.key)) {
      // normal character
    } else if (e.key.length === 1) {
      keyErrors.current++;
    }
  }, []);

  const onKeyUp = useCallback((e: KeyboardEvent) => {
    const downTime = keyDownTimes.current.get(e.key);
    if (downTime) {
      const holdTime = performance.now() - downTime;
      // Store hold time for averaging
      keyDownTimes.current.delete(e.key);
    }
  }, []);

  const onMouseMove = useCallback((e: MouseEvent) => {
    idleStart.current = Date.now();
    const now = Date.now();
    const pos = { x: e.clientX, y: e.clientY, time: now };

    if (mousePositions.current.length > 500) {
      mousePositions.current = mousePositions.current.slice(-250);
    }
    mousePositions.current.push(pos);

    if (lastMousePos.current && lastMouseTime.current > 0) {
      const dt = (now - lastMouseTime.current) / 1000;
      if (dt > 0) {
        const dx = e.clientX - lastMousePos.current.x;
        const dy = e.clientY - lastMousePos.current.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const speed = dist / dt;

        mouseSpeeds.current.push(speed);
        if (mouseSpeeds.current.length > 200) {
          mouseSpeeds.current = mouseSpeeds.current.slice(-100);
        }

        mouseDistances.current += dist;

        if (mouseSpeeds.current.length >= 2) {
          const prevSpeed = mouseSpeeds.current[mouseSpeeds.current.length - 2];
          const acceleration = (speed - prevSpeed) / dt;
          mouseAccelerations.current.push(acceleration);
          if (mouseAccelerations.current.length > 200) {
            mouseAccelerations.current = mouseAccelerations.current.slice(-100);
          }
        }
      }
    }

    lastMousePos.current = { x: e.clientX, y: e.clientY };
    lastMouseTime.current = now;
  }, []);

  const onMouseDown = useCallback((e: MouseEvent) => {
    idleStart.current = Date.now();
    mouseClickStart.current = performance.now();
  }, []);

  const onMouseUp = useCallback((e: MouseEvent) => {
    if (mouseClickStart.current) {
      const duration = performance.now() - mouseClickStart.current;
      clickDurations.current.push(duration);
      if (clickDurations.current.length > 100) {
        clickDurations.current = clickDurations.current.slice(-50);
      }
      mouseClickStart.current = null;
    }
  }, []);

  const onScroll = useCallback((e: Event) => {
    idleStart.current = Date.now();
    const now = Date.now();
    const scrollTop = window.scrollY || document.documentElement.scrollTop;

    if (lastScrollTime.current > 0) {
      const dt = (now - lastScrollTime.current) / 1000;
      const dist = Math.abs(scrollTop - lastScrollPos.current);
      if (dt > 0) {
        const speed = dist / dt;
        scrollEvents.current.push({ speed, distance: dist, timestamp: now });
        if (scrollEvents.current.length > 200) {
          scrollEvents.current = scrollEvents.current.slice(-100);
        }
      }
    }

    lastScrollPos.current = scrollTop;
    lastScrollTime.current = now;
  }, []);

  useEffect(() => {
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mouseup', onMouseUp);
    window.addEventListener('scroll', onScroll);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keydown', onKeyUp);
      document.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('scroll', onScroll);
    };
  }, [onKeyDown, onKeyUp, onMouseMove, onMouseDown, onMouseUp, onScroll]);

  const getKeyboardData = useCallback((): KeyboardData => {
    const times = keyPressTimes.current;
    let avgFlightTime = 0;
    let avgDigraphTime = 0;
    let avgTrigraphTime = 0;

    if (times.length >= 2) {
      const intervals: number[] = [];
      for (let i = 1; i < times.length; i++) {
        intervals.push(times[i] - times[i - 1]);
      }
      avgFlightTime = intervals.reduce((a, b) => a + b, 0) / intervals.length;

      if (intervals.length >= 2) {
        const digraphs: number[] = [];
        for (let i = 1; i < intervals.length; i++) {
          digraphs.push(intervals[i] + intervals[i - 1]);
        }
        avgDigraphTime = digraphs.reduce((a, b) => a + b, 0) / digraphs.length;
      }

      if (intervals.length >= 3) {
        const trigraphs: number[] = [];
        for (let i = 2; i < intervals.length; i++) {
          trigraphs.push(intervals[i] + intervals[i - 1] + intervals[i - 2]);
        }
        avgTrigraphTime = trigraphs.reduce((a, b) => a + b, 0) / trigraphs.length;
      }
    }

    const typingSpeed = times.length > 1 ? (times.length / ((times[times.length - 1] - times[0]) / 1000 / 60)) : 0;

    const holdTimes: number[] = [];
    keyDownTimes.current.forEach((downTime, key) => {
      // This captures currently held keys
    });

    const avgHoldTime = holdTimes.length > 0
      ? holdTimes.reduce((a, b) => a + b, 0) / holdTimes.length
      : avgFlightTime * 0.6;

    const errorRate = totalKeys.current > 0 ? keyErrors.current / totalKeys.current : 0;
    const backspaceRatio = totalKeys.current > 0 ? keyBackspaces.current / totalKeys.current : 0;

    return {
      typing_speed: Math.round(typingSpeed * 100) / 100,
      hold_time: Math.round(avgHoldTime * 100) / 100,
      flight_time: Math.round(avgFlightTime * 100) / 100,
      digraph_time: Math.round(avgDigraphTime * 100) / 100,
      trigraph_time: Math.round(avgTrigraphTime * 100) / 100,
      error_rate: Math.round(errorRate * 1000) / 1000,
      backspace_ratio: Math.round(backspaceRatio * 1000) / 1000,
    };
  }, []);

  const getMouseData = useCallback((): MouseData => {
    const speeds = mouseSpeeds.current;
    const accelerations = mouseAccelerations.current;
    const clickDur = clickDurations.current;

    const avgSpeed = speeds.length > 0 ? speeds.reduce((a, b) => a + b, 0) / speeds.length : 0;
    const avgAcceleration = accelerations.length > 0 ? accelerations.reduce((a, b) => a + b, 0) / accelerations.length : 0;
    const avgClickDuration = clickDur.length > 0 ? clickDur.reduce((a, b) => a + b, 0) / clickDur.length : 0;

    let curvature = 0;
    const positions = mousePositions.current;
    if (positions.length >= 3) {
      let totalCurvature = 0;
      for (let i = 2; i < positions.length; i++) {
        const p1 = positions[i - 2];
        const p2 = positions[i - 1];
        const p3 = positions[i];
        const d1x = p2.x - p1.x;
        const d1y = p2.y - p1.y;
        const d2x = p3.x - p2.x;
        const d2y = p3.y - p2.y;
        const cross = d1x * d2y - d1y * d2x;
        const mag1 = Math.sqrt(d1x * d1x + d1y * d1y);
        const mag2 = Math.sqrt(d2x * d2x + d2y * d2y);
        if (mag1 > 0 && mag2 > 0) {
          totalCurvature += Math.abs(cross / (mag1 * mag2));
        }
      }
      curvature = totalCurvature / (positions.length - 2);
    }

    const now = Date.now();
    const currentIdle = (now - idleStart.current) / 1000;

    return {
      speed: Math.round(avgSpeed * 100) / 100,
      acceleration: Math.round(avgAcceleration * 100) / 100,
      click_duration: Math.round(avgClickDuration * 100) / 100,
      cursor_curvature: Math.round(curvature * 1000) / 1000,
      idle_time: Math.round(currentIdle * 100) / 100,
      travel_distance: Math.round(mouseDistances.current * 100) / 100,
    };
  }, []);

  const getScrollData = useCallback((): ScrollData => {
    const events = scrollEvents.current;
    if (events.length === 0) {
      return { ...defaultScrollData };
    }

    const avgSpeed = events.reduce((a, b) => a + b.speed, 0) / events.length;
    const totalDistance = events.reduce((a, b) => a + b.distance, 0);

    let avgPause = 0;
    if (events.length >= 2) {
      const pauses: number[] = [];
      for (let i = 1; i < events.length; i++) {
        pauses.push((events[i].timestamp - events[i - 1].timestamp) / 1000);
      }
      avgPause = pauses.reduce((a, b) => a + b, 0) / pauses.length;
    }

    const timeSpan = (events[events.length - 1].timestamp - events[0].timestamp) / 1000;
    const frequency = timeSpan > 0 ? events.length / timeSpan : 0;

    return {
      speed: Math.round(avgSpeed * 100) / 100,
      distance: Math.round(totalDistance * 100) / 100,
      pause_duration: Math.round(avgPause * 100) / 100,
      frequency: Math.round(frequency * 100) / 100,
    };
  }, []);

  const getSnapshot = useCallback((): BehaviorCapture => {
    const snapshot: BehaviorCapture = {
      keyboard: getKeyboardData(),
      mouse: getMouseData(),
      scroll: getScrollData(),
    };
    return snapshot;
  }, [getKeyboardData, getMouseData, getScrollData]);

  const reset = useCallback(() => {
    keyDownTimes.current.clear();
    keyPressTimes.current = [];
    keyErrors.current = 0;
    keyBackspaces.current = 0;
    totalKeys.current = 0;
    mousePositions.current = [];
    mouseClickStart.current = null;
    clickDurations.current = [];
    mouseSpeeds.current = [];
    mouseAccelerations.current = [];
    mouseDistances.current = 0;
    lastMousePos.current = null;
    lastMouseTime.current = 0;
    scrollEvents.current = [];
    lastScrollPos.current = 0;
    lastScrollTime.current = 0;
    idleStart.current = Date.now();
    totalIdleTime.current = 0;
  }, []);

  const hasActivity = useCallback((): boolean => {
    const hasKeyboard = keyPressTimes.current.length >= 3;
    const hasMouse = mousePositions.current.length >= 5;
    const hasScroll = scrollEvents.current.length >= 1;
    return hasKeyboard || hasMouse || hasScroll;
  }, []);

  return {
    getSnapshot,
    hasActivity,
    reset,
  };
}
