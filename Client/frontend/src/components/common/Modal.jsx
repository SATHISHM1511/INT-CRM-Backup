import React from 'react';

export default function Modal({title, message, onClose}) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white p-6 rounded-lg max-w-md w-full">
        <h3 className="text-lg font-bold text-primary-800 mb-2">{title}</h3>

        <div
          className="text-sm text-gray-700 mb-4"
          dangerouslySetInnerHTML={{ __html: message }}
        />

        <button
          className="py-2 px-4 bg-primary-600 text-white rounded"
          onClick={onClose}
        >
          OK
        </button>
      </div>
    </div>
  );
}

