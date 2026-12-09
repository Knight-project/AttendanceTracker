import React from 'react';
import { KeyboardTypeOptions, Text, TextInput, View } from 'react-native';
import { Colors } from '../styles/colors';
import { cn } from '../lib/utils';

export type TextInputHandle = React.ComponentRef<typeof TextInput>;

interface InputProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  error?: string;
  inputRef?: React.RefObject<TextInputHandle | null>;
  autoFocus?: boolean;
}

const Input: React.FC<InputProps> = ({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType = 'default',
  error,
  inputRef,
  autoFocus,
}) => {
  return (
    <View className="mb-4">
      <Text className="text-sm font-medium text-zinc-900 dark:text-zinc-50 mb-1.5">
        {label}
      </Text>
      <TextInput
        ref={inputRef}
        autoFocus={autoFocus}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.zinc[400]}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        className={cn(
          'border rounded-md px-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-50 bg-white dark:bg-zinc-950',
          error
            ? 'border-red-500 dark:border-red-500'
            : 'border-zinc-200 dark:border-zinc-800',
        )}
      />
      {error ? (
        <Text className="text-xs text-red-500 dark:text-red-400 mt-1.5">
          {error}
        </Text>
      ) : null}
    </View>
  );
};

export default Input;
