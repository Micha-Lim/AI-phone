export type Contact = {
  id: string;
  name: string;
  avatarLabel: string;
  avatarColor: string;
  lastMessage: string;
  time: string;
};

export type ChatMessage = {
  id: string;
  sender: 'character' | 'user';
  text: string;
  time: string;
};

export const mockContacts: Contact[] = [
  {
    id: 'lin-zhixia',
    name: '林知夏',
    avatarLabel: '知夏',
    avatarColor: '#765F9D',
    lastMessage: '下次见面，一起去看海边的日落吧。',
    time: '刚刚',
  },
  {
    id: 'shen-xinghe',
    name: '沈星河',
    avatarLabel: '星河',
    avatarColor: '#416A8B',
    lastMessage: '我把那本书的结尾也看完了。',
    time: '12:40',
  },
  {
    id: 'a-che',
    name: '阿澈',
    avatarLabel: '阿澈',
    avatarColor: '#8C6657',
    lastMessage: '今天的云看起来像一只鲸鱼。',
    time: '昨天',
  },
  {
    id: 'yue-bai',
    name: '月白',
    avatarLabel: '月白',
    avatarColor: '#537C76',
    lastMessage: '晚安，记得给自己留一点休息时间。',
    time: '周一',
  },
];

export const mockConversations: Record<string, ChatMessage[]> = {
  'lin-zhixia': [
    {
      id: 'lin-1',
      sender: 'character',
      text: '今天路过那家小书店，想起你上次说喜欢靠窗的位置。',
      time: '20:14',
    },
    {
      id: 'lin-2',
      sender: 'user',
      text: '他们还在门口摆那盆薄荷吗？',
      time: '20:16',
    },
    {
      id: 'lin-3',
      sender: 'character',
      text: '还在呢，长得比上次更茂盛了。老板说最近开了新书架。',
      time: '20:17',
    },
    {
      id: 'lin-4',
      sender: 'character',
      text: '下次见面，一起去看海边的日落吧。',
      time: '20:18',
    },
  ],
  'shen-xinghe': [
    {
      id: 'shen-1',
      sender: 'character',
      text: '我把那本书的结尾也看完了。最后那封信，写得真好。',
      time: '12:38',
    },
    {
      id: 'shen-2',
      sender: 'user',
      text: '你觉得他们最后真的见面了吗？',
      time: '12:40',
    },
  ],
  'a-che': [
    {
      id: 'che-1',
      sender: 'character',
      text: '今天的云看起来像一只鲸鱼，慢悠悠地游过屋顶。',
      time: '昨天 18:22',
    },
  ],
  'yue-bai': [
    {
      id: 'yue-1',
      sender: 'character',
      text: '晚安，记得给自己留一点休息时间。',
      time: '周一 22:06',
    },
  ],
};
