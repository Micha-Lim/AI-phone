export type ProfilePhotoMock = {
  id: string;
  label: string;
  color: string;
};

export type ProfileMock = {
  displayName: string;
  avatarLabel: string;
  avatarColor: string;
  signature: string;
  wallpaper: {
    title: string;
    subtitle: string;
    color: string;
  };
  photos: ProfilePhotoMock[];
};

export const userProfileMockData: ProfileMock = {
  displayName: '林间晚风',
  avatarLabel: '我',
  avatarColor: '#4C729F',
  signature: '把平凡的日子，过成喜欢的样子。',
  wallpaper: {
    title: '留一点时间给生活',
    subtitle: '我的主页壁纸',
    color: '#263D55',
  },
  photos: [
    { id: 'user-photo-1', label: '海边散步', color: '#37546A' },
    { id: 'user-photo-2', label: '窗边的光', color: '#665B4C' },
    { id: 'user-photo-3', label: '周末片刻', color: '#4C5C52' },
    { id: 'user-photo-4', label: '收藏风景', color: '#514B68' },
  ],
};

export const characterProfileMockData: Record<string, ProfileMock> = {
  'lin-zhixia': {
    displayName: '林知夏',
    avatarLabel: '知夏',
    avatarColor: '#765F9D',
    signature: '风会记得每一朵花的方向。',
    wallpaper: {
      title: '夏日来信',
      subtitle: '角色主页壁纸',
      color: '#604E79',
    },
    photos: [
      { id: 'lin-photo-1', label: '旧书店', color: '#6A5948' },
      { id: 'lin-photo-2', label: '海边日落', color: '#775767' },
      { id: 'lin-photo-3', label: '窗台薄荷', color: '#496456' },
      { id: 'lin-photo-4', label: '散步途中', color: '#4B5A72' },
    ],
  },
  'shen-xinghe': {
    displayName: '沈星河',
    avatarLabel: '星河',
    avatarColor: '#416A8B',
    signature: '夜色很长，但总有星光。',
    wallpaper: {
      title: '星河入梦',
      subtitle: '角色主页壁纸',
      color: '#263F60',
    },
    photos: [
      { id: 'shen-photo-1', label: '深夜书页', color: '#3D4B65' },
      { id: 'shen-photo-2', label: '远处灯火', color: '#665447' },
      { id: 'shen-photo-3', label: '天台夜空', color: '#34445A' },
      { id: 'shen-photo-4', label: '旅途途中', color: '#56635F' },
    ],
  },
  'a-che': {
    displayName: '阿澈',
    avatarLabel: '阿澈',
    avatarColor: '#8C6657',
    signature: '今天也要去看看云。',
    wallpaper: {
      title: '云朵慢慢游',
      subtitle: '角色主页壁纸',
      color: '#665047',
    },
    photos: [
      { id: 'che-photo-1', label: '鲸鱼云', color: '#4C6276' },
      { id: 'che-photo-2', label: '路边小店', color: '#665748' },
      { id: 'che-photo-3', label: '晴天午后', color: '#6D6251' },
      { id: 'che-photo-4', label: '随手一拍', color: '#52665E' },
    ],
  },
  'yue-bai': {
    displayName: '月白',
    avatarLabel: '月白',
    avatarColor: '#537C76',
    signature: '愿每个夜晚都有温柔的月光。',
    wallpaper: {
      title: '月色正好',
      subtitle: '角色主页壁纸',
      color: '#365856',
    },
    photos: [
      { id: 'yue-photo-1', label: '月光庭院', color: '#3F5C59' },
      { id: 'yue-photo-2', label: '一杯热茶', color: '#695B4A' },
      { id: 'yue-photo-3', label: '窗外夜色', color: '#394A60' },
      { id: 'yue-photo-4', label: '安静时光', color: '#5A5263' },
    ],
  },
};
