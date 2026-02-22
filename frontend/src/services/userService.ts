import api, { BASE_URL } from './api';
import type { User } from '../types/auth';

export const updateUsername = async (username: string): Promise<User> => {
  return api.patch<User>('/me', { username });
};

export const uploadAvatar = async (file: File): Promise<User> => {
  const formData = new FormData();
  formData.append('avatar', file);
  return api.postFormData<User>('/me/avatar', formData);
};

export const getAvatarUrl = (avatarPath: string | null): string => {
  if (!avatarPath) return 'https://ui-avatars.com/api/?name=User&background=3DDC84&color=fff';
  if (avatarPath.startsWith('http')) return avatarPath;
  return `${BASE_URL}${avatarPath}`;
};
