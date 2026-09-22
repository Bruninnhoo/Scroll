import { api } from './client';

export const uploadsApi = {
  presign: (filename, contentType, subfolder = 'images', existingKey = null) => {
    const body = { filename, content_type: contentType, subfolder };
    if (existingKey) body.existing_key = existingKey;
    return api.post('/uploads/presign', body);
  },

  uploadToR2: async (file, subfolder = 'images', existingKey = null) => {
    const { data } = await uploadsApi.presign(file.name, file.type, subfolder, existingKey);
    await fetch(data.upload_url, {
      method: 'PUT',
      body: file,
      headers: { 'Content-Type': file.type },
    });
    return data.key;
  },
};
