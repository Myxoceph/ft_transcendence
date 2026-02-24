import api, { BASE_URL } from './api';


export const getAvatarUrl = (avatarPath: string | null): string => {
  if (!avatarPath) return 'https://ui-avatars.com/api/?name=User&background=3DDC84&color=fff';
  if (avatarPath.startsWith('http')) return avatarPath;
  return `${BASE_URL}${avatarPath}`;
};
