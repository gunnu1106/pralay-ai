import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { RiskLevel, getRisk } from '../theme/colors';

interface RiskBadgeProps {
  level: RiskLevel;
  size?: 'sm' | 'md' | 'lg';
  pulse?: boolean;
}

export default function RiskBadge({ level, size = 'md', pulse = false }: RiskBadgeProps) {
  const risk = getRisk(level);
  const anim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!pulse || level !== 'critical') return;
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 0.4, duration: 700, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    ).start();
  }, [pulse, level]);

  const sizeStyle = size === 'sm'
    ? { paddingHorizontal: 8, paddingVertical: 3, fontSize: 9 }
    : size === 'lg'
    ? { paddingHorizontal: 16, paddingVertical: 6, fontSize: 13 }
    : { paddingHorizontal: 10, paddingVertical: 4, fontSize: 10 };

  return (
    <View style={[styles.badge, {
      backgroundColor: risk.bg,
      borderColor: risk.border,
      paddingHorizontal: sizeStyle.paddingHorizontal,
      paddingVertical: sizeStyle.paddingVertical,
    }]}>
      {level === 'critical' && pulse && (
        <Animated.View style={[styles.dot, { backgroundColor: risk.color, opacity: anim }]} />
      )}
      <Text style={[styles.text, { color: risk.text, fontSize: sizeStyle.fontSize }]}>
        {level.toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  text: {
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});
