import React, { useState, useRef } from 'react';
import axios from 'axios';

const ProfilePictureUpload = ({ userId, currentImage, onUploadSuccess }) => {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(currentImage || null);
  const fileInputRef = useRef(null);
  const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Validate file type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      alert('Please select a valid image file (JPEG, PNG, GIF, WEBP)');
      return;
    }

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('Image size should be less than 5MB');
      return;
    }

    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreview(reader.result);
    };
    reader.readAsDataURL(file);

    // Upload the file
    uploadFile(file);
  };

  const uploadFile = async (file) => {
    setUploading(true);
    const formData = new FormData();
    formData.append('profile_image', file);  // ← Matches your backend field name

    try {
      const token = localStorage.getItem('cc_token');
      const response = await axios.post(
        `${API_URL}/api/users/profile-image/${userId}`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
            'Authorization': `Bearer ${token}`
          }
        }
      );

      if (response.data.profile_image) {
        const imageUrl = `${API_URL}/${response.data.profile_image}`;
        setPreview(imageUrl);
        
        if (onUploadSuccess) {
          onUploadSuccess(response.data.profile_image);
        }
        
        alert('Profile picture updated successfully!');
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('Failed to upload profile picture. Please try again.');
      setPreview(currentImage || null);
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    if (!window.confirm('Are you sure you want to remove your profile picture?')) return;

    try {
      const token = localStorage.getItem('cc_token');
      await axios.put(
        `${API_URL}/api/users/${userId}`,
        { profile_image: null },
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      setPreview(null);
      if (onUploadSuccess) {
        onUploadSuccess(null);
      }
      alert('Profile picture removed successfully');
    } catch (error) {
      console.error('Delete error:', error);
      alert('Failed to remove profile picture');
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current.click();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '15px', padding: '20px' }}>
      <div style={{ position: 'relative', width: '150px', height: '150px', borderRadius: '50%', overflow: 'hidden', border: '3px solid #e0e0e0', background: '#f5f5f5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {preview ? (
          <img src={preview} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <div style={{ fontSize: '60px', color: '#bdbdbd' }}>📷</div>
        )}
        {uploading && (
          <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ border: '4px solid rgba(255,255,255,0.3)', borderRadius: '50%', borderTop: '4px solid #ffffff', width: '40px', height: '40px', animation: 'spin 1s linear infinite' }}></div>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: '10px' }}>
        <input type="file" ref={fileInputRef} onChange={handleFileSelect} accept="image/*" style={{ display: 'none' }} />
        <button onClick={triggerFileInput} disabled={uploading} style={{ padding: '8px 20px', background: '#4CAF50', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontSize: '14px', fontWeight: '500' }}>
          {uploading ? 'Uploading...' : 'Upload Picture'}
        </button>
        {preview && (
          <button onClick={handleRemove} disabled={uploading} style={{ padding: '8px 20px', background: '#f44336', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontSize: '14px', fontWeight: '500' }}>
            Remove
          </button>
        )}
      </div>
      <small style={{ color: '#757575', fontSize: '12px' }}>
        Supported formats: JPEG, PNG, GIF, WEBP (Max 5MB)
      </small>
    </div>
  );
};

export default ProfilePictureUpload;