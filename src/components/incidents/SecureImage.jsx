import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import LoadingSpinner from '@/components/ui/LoadingSpinner';

export default function SecureImage({ fileUri, alt, className }) {
  const [signedUrl, setSignedUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchSignedUrl() {
      if (!fileUri) {
        setLoading(false);
        return;
      }

      // If it's already a public URL, use it directly
      if (fileUri.startsWith('http')) {
        setSignedUrl(fileUri);
        setLoading(false);
        return;
      }

      try {
        const result = await base44.integrations.Core.CreateFileSignedUrl({
          file_uri: fileUri,
          expires_in: 3600 // 1 hour
        });
        setSignedUrl(result.signed_url);
      } catch (err) {
        console.error('Error creating signed URL:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchSignedUrl();
  }, [fileUri]);

  if (loading) {
    return (
      <div className={`${className} flex items-center justify-center bg-slate-100`}>
        <LoadingSpinner size="sm" />
      </div>
    );
  }

  if (error || !signedUrl) {
    return (
      <div className={`${className} flex items-center justify-center bg-slate-100 text-slate-400 text-xs`}>
        Unable to load image
      </div>
    );
  }

  return <img src={signedUrl} alt={alt} className={className} />;
}