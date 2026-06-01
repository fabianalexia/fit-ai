import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Vibration } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Colors } from '@/constants/colors';

interface RestTimerProps {
  defaultSeconds?: number;
}

export default function RestTimer({ defaultSeconds = 90 }: RestTimerProps) {
  const [seconds, setSeconds] = useState(defaultSeconds);
  const [running, setRunning] = useState(false);
  const [customTime, setCustomTime] = useState(defaultSeconds);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setSeconds((prev) => {
          if (prev <= 1) {
            setRunning(false);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Vibration.vibrate([0, 300, 100, 300]);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running]);

  function toggle() {
    if (seconds === 0) {
      setSeconds(customTime);
      setRunning(true);
    } else {
      setRunning((r) => !r);
    }
  }

  function reset() {
    setRunning(false);
    setSeconds(customTime);
  }

  function setPreset(secs: number) {
    setRunning(false);
    setCustomTime(secs);
    setSeconds(secs);
  }

  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  const displayTime = `${min}:${sec.toString().padStart(2, '0')}`;
  const pct = customTime > 0 ? seconds / customTime : 0;
  const isComplete = seconds === 0;

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Rest Timer</Text>

      <View style={styles.timerRow}>
        <View style={styles.ringContainer}>
          <View style={[styles.ringFill, { opacity: pct }]} />
          <Text style={[styles.time, isComplete && styles.timeComplete]}>{displayTime}</Text>
        </View>
      </View>

      <View style={styles.presets}>
        {[30, 60, 90, 120, 180].map((s) => (
          <TouchableOpacity
            key={s}
            onPress={() => setPreset(s)}
            style={[styles.preset, customTime === s && styles.presetActive]}
          >
            <Text style={[styles.presetLabel, customTime === s && styles.presetLabelActive]}>
              {s < 60 ? `${s}s` : `${s / 60}m`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.buttons}>
        <TouchableOpacity onPress={reset} style={styles.resetBtn}>
          <Text style={styles.resetLabel}>Reset</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={toggle}
          style={[styles.startBtn, running && styles.startBtnRunning, isComplete && styles.startBtnComplete]}
        >
          <Text style={styles.startLabel}>
            {isComplete ? 'Restart' : running ? 'Pause' : 'Start'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    marginVertical: 8,
  },
  heading: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 12,
    textAlign: 'center',
  },
  timerRow: {
    alignItems: 'center',
    marginBottom: 12,
  },
  ringContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 4,
    borderColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  ringFill: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    borderRadius: 50,
    backgroundColor: Colors.primaryDark,
  },
  time: {
    color: Colors.text,
    fontSize: 28,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  timeComplete: {
    color: Colors.primary,
  },
  presets: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
  },
  preset: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  presetActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryDark + '33',
  },
  presetLabel: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  presetLabelActive: {
    color: Colors.primary,
  },
  buttons: {
    flexDirection: 'row',
    gap: 10,
  },
  resetBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  resetLabel: {
    color: Colors.textSecondary,
    fontWeight: '600',
    fontSize: 14,
  },
  startBtn: {
    flex: 2,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    alignItems: 'center',
  },
  startBtnRunning: {
    backgroundColor: Colors.primaryDark,
  },
  startBtnComplete: {
    backgroundColor: Colors.success,
  },
  startLabel: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 14,
  },
});
