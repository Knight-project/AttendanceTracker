/**
 * EmptyState — centred placeholder for empty lists / cards.
 *
 * Renders both horizontally and vertically centred inside whatever
 * container it lives in. Pass a minHeight (default 120) to give the
 * card enough room to actually show the centred content.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface EmptyStateProps {
  message: string;
  minHeight?: number;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  message,
  minHeight = 120,
}) => (
  <View style={[styles.container, { minHeight }]}>
    <Text style={styles.text}>{message}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  text: {
    fontSize: 13,
    textAlign: 'center',
    color: '#71717a', // zinc-500 — same in light + dark, readable on white/zinc-900 card bg
  },
});

export default EmptyState;
