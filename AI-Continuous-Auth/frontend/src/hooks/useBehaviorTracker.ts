import { useEffect, useRef, useCallback } from 'react';
import { BehaviorCapture, KeyboardData, MouseData, ScrollData } from '../types';
import { isGlobalCaptureActive } from '../services/globalInput';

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

const round = (v: number, places: number) => Math.round(v * 10 ** places) / 10 ** places;
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
// Median: robust to the occasional spike, so one odd sample can't flag a window.
const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// Pointer speed is sampled over at least MOUSE_SAMPLE_MS of movement. Measuring
// between every pair of events divides by 1-2 ms whenever the page is busy and
// events are handled in a burst, which produced speeds 10-20x too high.
const MOUSE_SAMPLE_MS = 20;
// A longer gap means the pointer stopped: start a new stroke instead of
// recording a near-zero "speed" for the pause.
const MOUSE_PAUSE_MS = 250;

/** Flight / digraph / trigraph timing and keys-per-minute from key-press times (ms). */
function keyTimingStats(times: number[]) {
  const intervals: number[] = [];
  for (let i = 1; i < times.length; i++) intervals.push(times[i] - times[i - 1]);
  const digraphs: number[] = [];
  for (let i = 1; i < intervals.length; i++) digraphs.push(intervals[i] + intervals[i - 1]);
  const trigraphs: number[] = [];
  for (let i = 2; i < intervals.length; i++) trigraphs.push(intervals[i] + intervals[i - 1] + intervals[i - 2]);
  return {
    flight: mean(intervals),
    digraph: mean(digraphs),
    trigraph: mean(trigraphs),
    speed: times.length > 1 ? times.length / ((times[times.length - 1] - times[0]) / 1000 / 60) : 0,
  };
}

function pathCurvature(positions: { x: number; y: number }[]) {
  if (positions.length < 3) return 0;
  let total = 0;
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
    if (mag1 > 0 && mag2 > 0) total += Math.abs(cross / (mag1 * mag2));
  }
  return total / (positions.length - 2);
}

function scrollStats(events: { speed: number; distance: number; timestamp: number }[]): ScrollData {
  if (events.length === 0) return { ...defaultScrollData };
  const pauses: number[] = [];
  for (let i = 1; i < events.length; i++) pauses.push((events[i].timestamp - events[i - 1].timestamp) / 1000);
  const timeSpan = (events[events.length - 1].timestamp - events[0].timestamp) / 1000;
  return {
    speed: round(median(events.map((e) => e.speed)), 2),
    distance: round(events.reduce((a, b) => a + b.distance, 0), 2),
    pause_duration: round(mean(pauses), 2),
    frequency: round(timeSpan > 0 ? events.length / timeSpan : 0, 2),
  };
}

export function useBehaviorTracker() {
  const keyDownTimes = useRef<Map<string, number>>(new Map());
  const keyPressTimes = useRef<number[]>([]);
  const keyErrors = useRef<number>(0);
  const keyBackspaces = useRef<number>(0);
  const totalKeys = useRef<number>(0);
  const holdTimes = useRef<number[]>([]);
  // Timestamped (epoch ms) key events and hold times for windowed samples.
  const recentKeys = useRef<{ t: number; backspace: boolean; error: boolean }[]>([]);
  const recentHolds = useRef<{ t: number; v: number }[]>([]);

  const mousePositions = useRef<{ x: number; y: number; time: number }[]>([]);
  const mouseClickStart = useRef<number | null>(null);
  const clickDurations = useRef<number[]>([]);
  const mouseSpeeds = useRef<number[]>([]);
  const mouseAccelerations = useRef<number[]>([]);
  const mouseDistances = useRef<number>(0);
  const lastMousePos = useRef<{ x: number; y: number } | null>(null);
  const lastMouseTime = useRef<number>(0);
  const mouseStrokeDist = useRef<number>(0);
  const mouseNewStroke = useRef<boolean>(false);

  const scrollEvents = useRef<{ speed: number; distance: number; timestamp: number }[]>([]);
  const lastScrollPos = useRef<number>(0);
  const lastScrollTime = useRef<number>(0);
  const lastScrollTarget = useRef<EventTarget | null>(null);
  const lastWheelAt = useRef<number>(0);

  // Timestamped samples for windowed ("what is happening right now") statistics.
  const recentMouse = useRef<{ t: number; v: number }[]>([]);
  const recentClicks = useRef<{ t: number; v: number }[]>([]);

  const idleStart = useRef<number>(Date.now());
  const totalIdleTime = useRef<number>(0);

  const recordHoldTime = useCallback((holdTime: number) => {
    if (holdTime <= 0 || holdTime > 2000) return;
    holdTimes.current.push(holdTime);
    recentHolds.current.push({ t: Date.now(), v: holdTime });
    if (recentHolds.current.length > 400) {
      recentHolds.current = recentHolds.current.slice(-200);
    }
    if (holdTimes.current.length > 200) {
      holdTimes.current = holdTimes.current.slice(-100);
    }
  }, []);

  const recordRecentKey = useCallback((backspace: boolean, error: boolean, t: number = Date.now()) => {
    recentKeys.current.push({ t, backspace, error });
    if (recentKeys.current.length > 600) {
      recentKeys.current = recentKeys.current.slice(-300);
    }
  }, []);

  const onKeyDown = useCallback((e: KeyboardEvent) => {
    if (isGlobalCaptureActive()) return;
    idleStart.current = Date.now();
    const now = performance.now();
    if (e.repeat) return;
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

    if (e.key.length === 1 || e.key === 'Backspace') {
      recordRecentKey(e.key === 'Backspace', e.key.length === 1 && !/[A-Za-z ]/.test(e.key));
    }
  }, [recordRecentKey]);

  const onKeyUp = useCallback((e: KeyboardEvent) => {
    if (isGlobalCaptureActive()) return;
    const downTime = keyDownTimes.current.get(e.key);
    if (downTime) {
      recordHoldTime(performance.now() - downTime);
      keyDownTimes.current.delete(e.key);
    }
  }, [recordHoldTime]);

  const recordMouseMove = useCallback((x: number, y: number, now: number) => {
    idleStart.current = Date.now();
    const pos = { x, y, time: now };

    if (mousePositions.current.length > 500) {
      mousePositions.current = mousePositions.current.slice(-250);
    }
    mousePositions.current.push(pos);

    const prev = mousePositions.current[mousePositions.current.length - 2];
    if (prev && now - prev.time > MOUSE_PAUSE_MS) {
      // The pointer was resting: begin a new stroke here.
      mouseStrokeDist.current = 0;
      mouseNewStroke.current = true;
      lastMousePos.current = { x, y };
      lastMouseTime.current = now;
      return;
    }
    if (prev) mouseStrokeDist.current += Math.hypot(x - prev.x, y - prev.y);

    if (lastMousePos.current && lastMouseTime.current > 0) {
      const elapsedMs = now - lastMouseTime.current;
      if (elapsedMs < MOUSE_SAMPLE_MS) return; // keep accumulating the path
      const dt = elapsedMs / 1000;
      {
        const dist = mouseStrokeDist.current;
        mouseStrokeDist.current = 0;
        const speed = dist / dt;

        mouseSpeeds.current.push(speed);
        if (mouseSpeeds.current.length > 200) {
          mouseSpeeds.current = mouseSpeeds.current.slice(-100);
        }

        mouseDistances.current += dist;
        recentMouse.current.push({ t: now, v: speed });
        if (recentMouse.current.length > 600) {
          recentMouse.current = recentMouse.current.slice(-300);
        }

        // The first sample of a new stroke has no meaningful acceleration:
        // the previous speed belongs to a movement that ended before the pause.
        const newStroke = mouseNewStroke.current;
        mouseNewStroke.current = false;
        if (!newStroke && mouseSpeeds.current.length >= 2) {
          const prevSpeed = mouseSpeeds.current[mouseSpeeds.current.length - 2];
          const acceleration = (speed - prevSpeed) / dt;
          mouseAccelerations.current.push(acceleration);
          if (mouseAccelerations.current.length > 200) {
            mouseAccelerations.current = mouseAccelerations.current.slice(-100);
          }
        }
      }
    }

    lastMousePos.current = { x, y };
    lastMouseTime.current = now;
  }, []);

  const onMouseMove = useCallback((e: MouseEvent) => {
    if (isGlobalCaptureActive()) return;
    // When the event happened, not when it was handled, on the Date.now() clock
    // (performance.timeOrigin drifts from it after the computer sleeps).
    recordMouseMove(e.clientX, e.clientY, Date.now() - (performance.now() - e.timeStamp));
  }, [recordMouseMove]);

  const recordMouseDown = useCallback(() => {
    idleStart.current = Date.now();
    mouseClickStart.current = performance.now();
  }, []);

  const recordMouseUp = useCallback(() => {
    if (mouseClickStart.current) {
      const duration = performance.now() - mouseClickStart.current;
      clickDurations.current.push(duration);
      recentClicks.current.push({ t: Date.now(), v: duration });
      if (recentClicks.current.length > 100) {
        recentClicks.current = recentClicks.current.slice(-50);
      }
      if (clickDurations.current.length > 100) {
        clickDurations.current = clickDurations.current.slice(-50);
      }
      mouseClickStart.current = null;
    }
  }, []);

  const onMouseDown = useCallback(() => {
    if (!isGlobalCaptureActive()) recordMouseDown();
  }, [recordMouseDown]);

  const onMouseUp = useCallback(() => {
    if (!isGlobalCaptureActive()) recordMouseUp();
  }, [recordMouseUp]);

  const recordScroll = useCallback((dist: number, now: number) => {
    idleStart.current = Date.now();
    if (lastScrollTime.current > 0) {
      const dt = (now - lastScrollTime.current) / 1000;
      if (dt > 0) {
        const speed = dist / dt;
        scrollEvents.current.push({ speed, distance: dist, timestamp: now });
        if (scrollEvents.current.length > 200) {
          scrollEvents.current = scrollEvents.current.slice(-100);
        }
      }
    }

    lastScrollTime.current = now;
  }, []);

  // Listens in the capture phase so scrolling inside any scrollable panel is
  // measured, not only scrolling of the page itself.
  const onWheel = useCallback(() => {
    lastWheelAt.current = Date.now();
  }, []);

  const onScroll = useCallback((e: Event) => {
    if (isGlobalCaptureActive()) return;
    // Only wheel/trackpad scrolling is behaviour; scrolls caused by Space,
    // Page Down, arrow keys or focus changes are not.
    if (Date.now() - lastWheelAt.current > 400) return;
    const target = e.target;
    const scrollTop =
      target instanceof Element ? target.scrollTop : window.scrollY || document.documentElement.scrollTop;
    if (target !== lastScrollTarget.current) {
      lastScrollTarget.current = target;
      lastScrollPos.current = scrollTop;
      lastScrollTime.current = 0;
    }
    recordScroll(Math.abs(scrollTop - lastScrollPos.current), Date.now());
    lastScrollPos.current = scrollTop;
  }, [recordScroll]);

  useEffect(() => {
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    document.addEventListener('wheel', onWheel, { capture: true, passive: true });

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('scroll', onScroll, { capture: true });
      document.removeEventListener('wheel', onWheel, { capture: true });
    };
  }, [onKeyDown, onKeyUp, onMouseMove, onMouseDown, onMouseUp, onScroll, onWheel]);

  // System-wide input from the desktop shell: activity in any other app
  // (browser, editor, chat client...) feeds the same behavioural profile.
  useEffect(() => {
    if (!window.electronAPI?.onGlobalInput) return;
    return window.electronAPI.onGlobalInput((input) => {
      // Use the capture time, not the arrival time: relayed events (browser
      // extension) can arrive late or in bursts, which would distort rhythm.
      const now = input.t ?? Date.now();
      if (input.type === 'keyboard') {
        if (input.keyDown) {
          idleStart.current = Date.now();
          if (input.kind === 'char' || input.kind === 'backspace') {
            recordRecentKey(input.kind === 'backspace', false, now);
          }
          if (input.kind === 'char') {
            totalKeys.current++;
            const pressedAt = performance.now() - (Date.now() - now);
            const times = keyPressTimes.current;
            let i = times.length;
            while (i > 0 && times[i - 1] > pressedAt) i--; // keep order if events arrive out of order
            times.splice(i, 0, pressedAt);
            if (keyPressTimes.current.length > 200) {
              keyPressTimes.current = keyPressTimes.current.slice(-100);
            }
          } else if (input.kind === 'backspace') {
            keyBackspaces.current++;
          }
        } else if (input.keyUp && input.holdMs) {
          recordHoldTime(input.holdMs);
        }
      } else if (input.type === 'mouse' && input.x !== undefined && input.y !== undefined) {
        recordMouseMove(input.x, input.y, now);
      } else if (input.type === 'click') {
        if (input.down) recordMouseDown();
        if (input.up) recordMouseUp();
      } else if (input.type === 'scroll') {
        recordScroll(input.delta ?? 1, now);
      }
    });
  }, [recordHoldTime, recordRecentKey, recordMouseMove, recordMouseDown, recordMouseUp, recordScroll]);

  const getKeyboardData = useCallback((): KeyboardData => {
    const times = keyPressTimes.current;
    const timing = keyTimingStats(times);
    const avgFlightTime = timing.flight;
    const avgDigraphTime = timing.digraph;
    const avgTrigraphTime = timing.trigraph;
    const typingSpeed = timing.speed;

    const holds = holdTimes.current;
    const avgHoldTime = holds.length > 0
      ? holds.reduce((a, b) => a + b, 0) / holds.length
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

    const avgSpeed = median(speeds);
    const avgAcceleration = accelerations.length > 0 ? accelerations.reduce((a, b) => a + b, 0) / accelerations.length : 0;
    const avgClickDuration = clickDur.length > 0 ? clickDur.reduce((a, b) => a + b, 0) / clickDur.length : 0;

    const curvature = pathCurvature(mousePositions.current);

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

  const getScrollData = useCallback((): ScrollData => scrollStats(scrollEvents.current), []);

  const getSnapshot = useCallback((): BehaviorCapture => {
    const snapshot: BehaviorCapture = {
      keyboard: getKeyboardData(),
      mouse: getMouseData(),
      scroll: getScrollData(),
    };
    return snapshot;
  }, [getKeyboardData, getMouseData, getScrollData]);

  /**
   * Averages over the last `windowMs` only, or null when there was too little
   * activity of that kind to judge.
   */
  const getRecentStats = useCallback((windowMs: number) => {
    const since = Date.now() - windowMs;
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const mouse = recentMouse.current.filter((s) => s.t >= since).map((s) => s.v);
    const clicks = recentClicks.current.filter((s) => s.t >= since).map((s) => s.v);
    const scrolls = scrollEvents.current.filter((s) => s.timestamp >= since).map((s) => s.speed);
    const holds = recentHolds.current.filter((s) => s.t >= since).map((s) => s.v);
    return {
      hold_time: holds.length >= 8 ? Math.round(avg(holds) * 10) / 10 : null,
      mouse_speed: mouse.length >= 15 ? Math.round(median(mouse) * 10) / 10 : null,
      click_duration: clicks.length >= 3 ? Math.round(avg(clicks) * 10) / 10 : null,
      scroll_speed: scrolls.length >= 5 ? Math.round(median(scrolls) * 10) / 10 : null,
    };
  }, []);

  /**
   * A full behaviour sample built only from the last `windowMs` of activity.
   * Enrollment uses these so each training sample reflects one stretch of real
   * behaviour, letting the model learn how much the user naturally varies.
   * A behaviour with no activity in the window reports 0.
   */
  const getWindowSnapshot = useCallback((windowMs: number): BehaviorCapture => {
    const now = Date.now();
    const since = now - windowMs;

    const keys = recentKeys.current.filter((k) => k.t >= since);
    const chars = keys.filter((k) => !k.backspace);
    const timing = keyTimingStats(chars.map((k) => k.t));
    const holds = recentHolds.current.filter((h) => h.t >= since).map((h) => h.v);

    const moves = recentMouse.current.filter((m) => m.t >= since);
    const accelerations: number[] = [];
    for (let i = 1; i < moves.length; i++) {
      const dt = (moves[i].t - moves[i - 1].t) / 1000;
      if (dt > 0) accelerations.push((moves[i].v - moves[i - 1].v) / dt);
    }
    const positions = mousePositions.current.filter((p) => p.time >= since);
    let travel = 0;
    for (let i = 1; i < positions.length; i++) {
      travel += Math.hypot(positions[i].x - positions[i - 1].x, positions[i].y - positions[i - 1].y);
    }
    const clicks = recentClicks.current.filter((c) => c.t >= since).map((c) => c.v);

    return {
      keyboard: {
        typing_speed: round(timing.speed, 2),
        hold_time: round(mean(holds), 2),
        flight_time: round(timing.flight, 2),
        digraph_time: round(timing.digraph, 2),
        trigraph_time: round(timing.trigraph, 2),
        error_rate: round(chars.length ? keys.filter((k) => k.error).length / chars.length : 0, 3),
        backspace_ratio: round(chars.length ? keys.filter((k) => k.backspace).length / chars.length : 0, 3),
      },
      mouse: {
        speed: round(median(moves.map((m) => m.v)), 2),
        acceleration: round(mean(accelerations), 2),
        click_duration: round(mean(clicks), 2),
        cursor_curvature: round(pathCurvature(positions), 3),
        idle_time: round((now - idleStart.current) / 1000, 2),
        travel_distance: round(travel, 2),
      },
      scroll: scrollStats(scrollEvents.current.filter((e) => e.timestamp >= since)),
    };
  }, []);

  const reset = useCallback(() => {
    keyDownTimes.current.clear();
    keyPressTimes.current = [];
    keyErrors.current = 0;
    keyBackspaces.current = 0;
    totalKeys.current = 0;
    holdTimes.current = [];
    mousePositions.current = [];
    mouseClickStart.current = null;
    clickDurations.current = [];
    mouseSpeeds.current = [];
    mouseAccelerations.current = [];
    mouseDistances.current = 0;
    recentMouse.current = [];
    recentClicks.current = [];
    recentKeys.current = [];
    recentHolds.current = [];
    lastMousePos.current = null;
    lastMouseTime.current = 0;
    scrollEvents.current = [];
    lastScrollPos.current = 0;
    lastScrollTime.current = 0;
    lastScrollTarget.current = null;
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
    getRecentStats,
    getWindowSnapshot,
    hasActivity,
    reset,
  };
}
