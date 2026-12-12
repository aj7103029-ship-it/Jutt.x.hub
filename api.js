import axios from 'axios';
import { getFirebaseIdToken } from './firebase';

// Replace with your deployed backend URL (e.g. https://api.yourdomain.com)
export const API_BASE_URL = 'https://your-backend-domain.com';

async function authHeaders() {
  const token = await getFirebaseIdToken();
  return { Authorization: `Bearer ${token}` };
}

export async function syncSession() {
  const headers = await authHeaders();
  const res = await axios.post(`${API_BASE_URL}/api/auth/session`, {}, { headers });
  return res.data;
}

export async function fetchConnectedAccounts() {
  const headers = await authHeaders();
  const res = await axios.get(`${API_BASE_URL}/api/oauth/accounts`, { headers });
  return res.data.accounts;
}

export async function getOAuthConnectUrl(platform) {
  const headers = await authHeaders();
  const res = await axios.get(`${API_BASE_URL}/api/oauth/connect/${platform}`, { headers });
  return res.data.authUrl;
}

export async function removeConnectedAccount(accountId) {
  const headers = await authHeaders();
  await axios.delete(`${API_BASE_URL}/api/oauth/accounts/${accountId}`, { headers });
}

export async function publishToSocialAccounts({ file, caption, accountIds, onProgress }) {
  const headers = await authHeaders();
  const form = new FormData();
  if (file) {
    form.append('media', {
      uri: file.uri,
      name: file.name || `upload_${Date.now()}.mp4`,
      type: file.mimeType || 'video/mp4'
    });
  }
  form.append('caption', caption || '');
  form.append('accountIds', JSON.stringify(accountIds));

  const res = await axios.post(`${API_BASE_URL}/api/upload/publish`, form, {
    headers: {
      ...headers,
      'Content-Type': 'multipart/form-data'
    },
    onUploadProgress: (evt) => {
      if (evt.total && onProgress) {
        onProgress(Math.round((evt.loaded * 100) / evt.total));
      }
    }
  });
  return res.data;
}
