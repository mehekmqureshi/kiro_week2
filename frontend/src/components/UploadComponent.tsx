import { useState } from 'react';
import axios from 'axios';

type UploadMethod = 'local' | 'zip' | 'git';

interface UploadComponentProps {
  onUploadComplete: (sessionId: string) => void;
  onError: (error: string) => void;
}

export function UploadComponent({ onUploadComplete, onError }: UploadComponentProps) {
  const [method, setMethod] = useState<UploadMethod>('local');
  const [gitUrl, setGitUrl] = useState('');
  const [gitToken, setGitToken] = useState('');
  const [uploading, setUploading] = useState(false);

  const handleLocalUpload = async (files: FileList) => {
    setUploading(true);
    try {
      const formData = new FormData();
      Array.from(files).forEach(file => {
        formData.append('files', file);
      });

      const response = await axios.post('http://localhost:3000/api/upload/local', formData);
      onUploadComplete(response.data.sessionId);
    } catch (error: any) {
      onError(error.response?.data?.error || 'Failed to upload files');
    } finally {
      setUploading(false);
    }
  };

  const handleZipUpload = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('zipfile', file);

      const response = await axios.post('http://localhost:3000/api/upload/zip', formData);
      onUploadComplete(response.data.sessionId);
    } catch (error: any) {
      onError(error.response?.data?.error || 'Failed to upload ZIP');
    } finally {
      setUploading(false);
    }
  };

  const handleGitUpload = async () => {
    if (!gitUrl) {
      onError('Please enter a Git repository URL');
      return;
    }

    setUploading(true);
    try {
      const response = await axios.post('http://localhost:3000/api/upload/git', {
        url: gitUrl,
        token: gitToken || undefined
      });
      onUploadComplete(response.data.sessionId);
    } catch (error: any) {
      onError(error.response?.data?.error || 'Failed to clone repository');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-2xl font-bold mb-4">Upload Code for Analysis</h2>

      {/* Method Selection */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setMethod('local')}
          className={`px-4 py-2 rounded ${
            method === 'local'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
          }`}
        >
          Local Files
        </button>
        <button
          onClick={() => setMethod('zip')}
          className={`px-4 py-2 rounded ${
            method === 'zip'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
          }`}
        >
          ZIP Archive
        </button>
        <button
          onClick={() => setMethod('git')}
          className={`px-4 py-2 rounded ${
            method === 'git'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
          }`}
        >
          Git Repository
        </button>
      </div>

      {/* Upload Forms */}
      {method === 'local' && (
        <div>
          <label className="block mb-2 text-sm font-medium text-gray-700">
            Select Files
          </label>
          <input
            type="file"
            multiple
            onChange={(e) => e.target.files && handleLocalUpload(e.target.files)}
            disabled={uploading}
            className="block w-full text-sm text-gray-900 border border-gray-300 rounded-lg cursor-pointer bg-gray-50 focus:outline-none p-2"
          />
          <p className="mt-2 text-sm text-gray-500">
            Upload Python, Java, JavaScript, TypeScript, C#, or Go files
          </p>
        </div>
      )}

      {method === 'zip' && (
        <div>
          <label className="block mb-2 text-sm font-medium text-gray-700">
            Select ZIP File
          </label>
          <input
            type="file"
            accept=".zip"
            onChange={(e) => e.target.files?.[0] && handleZipUpload(e.target.files[0])}
            disabled={uploading}
            className="block w-full text-sm text-gray-900 border border-gray-300 rounded-lg cursor-pointer bg-gray-50 focus:outline-none p-2"
          />
          <p className="mt-2 text-sm text-gray-500">
            Upload a ZIP archive containing your codebase
          </p>
        </div>
      )}

      {method === 'git' && (
        <div className="space-y-4">
          <div>
            <label className="block mb-2 text-sm font-medium text-gray-700">
              Repository URL
            </label>
            <input
              type="text"
              value={gitUrl}
              onChange={(e) => setGitUrl(e.target.value)}
              placeholder="https://github.com/username/repo.git"
              disabled={uploading}
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block mb-2 text-sm font-medium text-gray-700">
              Access Token (Optional - for private repos)
            </label>
            <input
              type="password"
              value={gitToken}
              onChange={(e) => setGitToken(e.target.value)}
              placeholder="ghp_xxxxxxxxxxxx"
              disabled={uploading}
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <button
            onClick={handleGitUpload}
            disabled={uploading}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            {uploading ? 'Cloning...' : 'Clone Repository'}
          </button>
        </div>
      )}

      {uploading && (
        <div className="mt-4 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="ml-3 text-gray-600">Uploading...</span>
        </div>
      )}
    </div>
  );
}
