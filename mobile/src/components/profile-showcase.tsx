import { StyleSheet, Text, View } from 'react-native';

import { ContactAvatar } from '@/components/contact-avatar';
import type { ProfileMock } from '@/constants/profile-mock-data';

type ProfileShowcaseProps = {
  profile: ProfileMock;
  kind: 'user' | 'character';
};

export function ProfileShowcase({ profile, kind }: ProfileShowcaseProps) {
  const isUser = kind === 'user';
  const accentColor = isUser ? '#8DB5E8' : '#C1A7E8';

  return (
    <View style={styles.content}>
      <View style={styles.identity}>
        <View
          style={[
            styles.avatarRing,
            { borderColor: isUser ? '#46678C' : '#65527E' },
          ]}>
          <ContactAvatar
            label={profile.avatarLabel}
            accessibilityLabel={`${profile.displayName}的头像`}
            backgroundColor={profile.avatarColor}
            size={82}
          />
        </View>
        <Text style={[styles.kindLabel, { color: accentColor }]}>
          {isUser ? 'USER PROFILE' : 'CHARACTER PROFILE'}
        </Text>
        <Text style={styles.name}>{profile.displayName}</Text>
        <Text style={styles.signature}>{profile.signature}</Text>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>主页壁纸</Text>
          <Text style={styles.sectionHint}>静态展示</Text>
        </View>
        <View style={[styles.wallpaper, { backgroundColor: profile.wallpaper.color }]}>
          <View style={styles.wallpaperGlow} />
          <Text style={styles.wallpaperSubtitle}>{profile.wallpaper.subtitle}</Text>
          <Text style={styles.wallpaperTitle}>{profile.wallpaper.title}</Text>
          <View style={[styles.wallpaperAccent, { backgroundColor: accentColor }]} />
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>照片</Text>
          <Text style={styles.sectionHint}>主页展示</Text>
        </View>
        <View style={styles.photoGrid}>
          {profile.photos.map((photo) => (
            <View
              key={photo.id}
              style={[styles.photoPlaceholder, { backgroundColor: photo.color }]}>
              <View style={styles.photoMark}>
                <View style={[styles.photoMarkDot, { backgroundColor: accentColor }]} />
                <View style={styles.photoMarkLine} />
              </View>
              <Text style={styles.photoLabel}>{photo.label}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.photoNote}>照片展示区域 · 暂无可编辑内容</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 30,
    paddingBottom: 28,
  },
  identity: {
    alignItems: 'center',
    paddingTop: 16,
    paddingHorizontal: 18,
  },
  avatarRing: {
    padding: 5,
    borderWidth: 1,
    borderRadius: 52,
    marginBottom: 16,
  },
  kindLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
  },
  name: {
    color: '#F2F5FA',
    fontSize: 25,
    fontWeight: '700',
    marginTop: 8,
  },
  signature: {
    color: '#A0ACBD',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
  },
  section: {
    gap: 12,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: '#E8EDF5',
    fontSize: 15,
    fontWeight: '600',
  },
  sectionHint: {
    color: '#768397',
    fontSize: 11,
  },
  wallpaper: {
    minHeight: 164,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  wallpaperGlow: {
    position: 'absolute',
    width: 180,
    height: 180,
    top: -90,
    right: -25,
    borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  wallpaperSubtitle: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 10,
    letterSpacing: 1,
  },
  wallpaperTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '600',
    marginTop: 6,
  },
  wallpaperAccent: {
    width: 32,
    height: 3,
    borderRadius: 2,
    marginTop: 12,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  photoPlaceholder: {
    width: '48%',
    minHeight: 112,
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  photoMark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    opacity: 0.78,
  },
  photoMarkDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  photoMarkLine: {
    width: 22,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  photoLabel: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 11,
    fontWeight: '600',
  },
  photoNote: {
    color: '#68768A',
    fontSize: 10,
  },
});
