import { StyleSheet, Text, View } from 'react-native';

type ContactAvatarProps = {
  label: string;
  accessibilityLabel: string;
  backgroundColor: string;
  size?: number;
};

export function ContactAvatar({
  label,
  accessibilityLabel,
  backgroundColor,
  size = 54,
}: ContactAvatarProps) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
        },
      ]}>
      <Text style={[styles.label, { fontSize: size * 0.31 }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  label: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
