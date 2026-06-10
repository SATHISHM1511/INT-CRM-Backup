import React from 'react';

export default function LeaveCard({
  employeeName,
  type,
  startDate,
  endDate,
  slot,
  durationHours,
  startTime,
  endTime,
  status,
  reason,
  compOffDate // New Prop
}) {
  const formatDate = (dateStr, withDay = false) => {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    if (withDay) {
      const monthDay = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const weekday = d.toLocaleDateString('en-US', { weekday: 'long' });
      return `${monthDay}, ${weekday}`;
    }
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const calculateDays = (s, e) => {
    if (!s || !e) return 0;
    const start = new Date(s);
    const end = new Date(e);
    const diff = (end - start) / (1000 * 60 * 60 * 24);
    return Math.floor(diff) + 1;
  };

  let headerLineLabel = 'Leave Info';
  let headerLineValue = '-';

  // Map DB strings to logic
  if (type === 'Long Term') {
    headerLineLabel = 'Leave Duration';
    headerLineValue = `${formatDate(startDate)} – ${formatDate(endDate)}`;
  } else if (type === 'One Day') {
    headerLineLabel = 'Leave Date';
    headerLineValue = formatDate(startDate, true);
  } else if (type === 'Half Day') {
    headerLineLabel = 'Leave Date';
    headerLineValue = formatDate(startDate, true);
  } else if (type === 'Hourly Permission') {
    headerLineLabel = 'Permission Date';
    headerLineValue = formatDate(startDate, true);
  }

  return (
    <div className="bg-white rounded-lg border p-5 shadow-sm">
      <div className="flex justify-between items-start">
        <div>
          <h3 className="font-semibold text-gray-800 text-lg">{employeeName}</h3>
          <p className="text-sm text-gray-500 mb-2">Leave Summary</p>
        </div>
        <span className={`px-3 py-1 rounded text-xs font-semibold ${status === 'APPROVED' ? 'bg-green-100 text-green-700' : status === 'REJECTED' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
          {status}
        </span>
      </div>

      <p className="text-sm mb-2">
        <strong className="text-gray-700">Leave Type:</strong> <span className="font-medium text-primary-700">{type}</span>
      </p>

      <p className="text-sm mb-3">
        <strong>{headerLineLabel}:</strong> {headerLineValue}
      </p>

      {type === 'Comp Off' && compOffDate && (
        <p className="text-sm mb-3">
          <strong>Alternate Day:</strong> {formatDate(compOffDate, true)}
        </p>
      )}

      {type === 'Half Day' && (
        <p className="text-sm mb-3">
          <strong>Slot:</strong> {slot === 'FN' ? 'Forenoon (FN)' : 'Afternoon (AN)'}
        </p>
      )}

      {type === 'Hourly Permission' && (
        <p className="text-sm mb-3">
          <strong>Time:</strong> {startTime} → {endTime} ({durationHours} hrs)
        </p>
      )}

      {reason && (
        <div className="mt-4 p-3 bg-gray-50 rounded-lg border border-gray-100">
          <span className="text-xs font-bold text-gray-500 uppercase tracking-wide block mb-1">Reason</span>
          <p className="text-sm text-gray-800 italic">"{reason}"</p>
        </div>
      )}
    </div>
  );
}
