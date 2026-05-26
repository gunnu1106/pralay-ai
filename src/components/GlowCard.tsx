import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../theme/colors';

interface GlowCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  glowColor?: string;
  gradient?: readonly [string, string, ...string[]];
  noPad?: boolean;
}

export default function GlowCard({ children, style, glowColor, gradient, noPad }: GlowCardProps) {
  const glow = glowColor || Colors.orange;

  return (
    <View style={[styles.wrapper, { shadowColor: glow }, style]}>
      {gradient ? (
        <LinearGradient colors={gradient} style={[styles.inner, noPad && styles.noPad]}>
          {children}
        </LinearGradient>
      ) : (
        <View style={[styles.inner, styles.solidBg, noPad && styles.noPad]}>
          {children}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 20,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 12,
  },
  inner: {
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  solidBg: {
    backgroundColor: Colors.bgCard,
  },
  noPad: {
    padding: 0,
  },
});
