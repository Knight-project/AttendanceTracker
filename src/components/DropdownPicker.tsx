import React, { useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from './Icon';

export interface DropdownItem {
  label: string;
  value: string;
}

interface DropdownPickerProps {
  label: string;
  selectedValue: string;
  onValueChange: (itemValue: string) => void;
  items: DropdownItem[];
  placeholder?: string;
}

const DropdownPicker: React.FC<DropdownPickerProps> = ({
  label,
  selectedValue,
  onValueChange,
  items,
  placeholder = 'Select an option',
}) => {
  const [open, setOpen] = useState(false);
  const selectedItem = items.find(item => item.value === selectedValue);

  return (
    <View className="mb-4">
      <Text className="text-sm font-medium text-zinc-900 dark:text-zinc-50 mb-1.5">
        {label}
      </Text>
      <TouchableOpacity
        onPress={() => setOpen(true)}
        className="border border-zinc-200 dark:border-zinc-800 rounded-md px-3 py-2.5 bg-white dark:bg-zinc-950 flex-row justify-between items-center"
      >
        <Text className="text-sm text-zinc-900 dark:text-zinc-50">
          {selectedItem ? selectedItem.label : placeholder}
        </Text>
        <Icon name="chevronDown" size={16} color="#71717a" />
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          onPress={() => setOpen(false)}
          className="flex-1 bg-black/40 justify-center px-5"
        >
          <Pressable
            onPress={() => {}}
            className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-1 max-h-96"
          >
            {/* Modal header */}
            <View className="px-3 py-3 border-b border-zinc-100 dark:border-zinc-800">
              <Text className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {label}
              </Text>
            </View>
            <FlatList
              data={items}
              keyExtractor={item => item.value}
              className="py-1"
              renderItem={({ item }) => {
                const isSelected = item.value === selectedValue;
                return (
                  <TouchableOpacity
                    onPress={() => {
                      onValueChange(item.value);
                      setOpen(false);
                    }}
                    className={`mx-1 px-3 py-2.5 rounded-md flex-row justify-between items-center ${
                      isSelected ? 'bg-zinc-100 dark:bg-zinc-800' : ''
                    }`}
                  >
                    <Text
                      className={`text-sm ${
                        isSelected
                          ? 'font-semibold text-zinc-900 dark:text-zinc-50'
                          : 'text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {item.label}
                    </Text>
                    {isSelected ? (
                      <Icon name="check" size={14} color="#09090b" />
                    ) : null}
                  </TouchableOpacity>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

export default DropdownPicker;
