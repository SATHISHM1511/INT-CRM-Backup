import React from 'react';

export default function LeaveCard({
  employeeName,
  type,
    </div>
  );
}
  durationHours,
  startTime,
  endTime,
  status,
  reason,
}) {
  const formatDate = (dateStr, withDay = false) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    if (withDay) {
      const monthDay = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      const weekday = d.toLocaleDateString("en-US", { weekday: "long" });
      return `${monthDay}, ${weekday}`;
    export default function LeaveCard(props) {
      // Minimal render while debugging build issues
      return (
        <div className="bg-white rounded-lg border p-5 shadow-sm">
          <pre className="whitespace-pre-wrap text-sm">{JSON.stringify(props, null, 2)}</pre>
        </div>
      );
    }
      return (
        <div className="bg-white rounded-lg border p-5 shadow-sm">
          {/* EMPLOYEE NAME */}
          <h3 className="font-semibold text-gray-800 text-lg">{employeeName}</h3>
          <p className="text-sm text-gray-500 mb-3">Leave Summary</p>

          {/* MAIN HEADER LINE */}
          <p className="text-sm mb-3">
            <strong>{headerLineLabel}:</strong> {headerLineValue}
          </p>

          {/* REASON (if present) */}
          {reason && (
  let headerLineLabel, headerLineValue, box1Label, box1Value, box2Label, box2Value;
      headerLineLabel = "Permission Date";
  if (type === "full-single") {
    headerLineLabel = "Leave Date";
    headerLineValue = formatDate(startDate, true);
    box1Label = "Full / Long Days";
    box1Value = 1;
    box2Label = "Date & Day";
    box2Value = formatDate(startDate, true);
  } else if (type === "half") {
    const slotLabel = slot === "FN" ? "Forenoon (FN)" : "Afternoon (AN)";
    headerLineLabel = "Leave Date";
    headerLineValue = formatDate(startDate, true);
    box1Label = "Half Day";
    box1Value = "0.5";
    box2Label = "Slot";
    box2Value = slotLabel;
  } else if (type === "permission") {
    headerLineLabel = "Permission Date";
    headerLineValue = formatDate(startDate, true);
    box1Label = "Duration";
    // Clean LeaveCard component (single, well-formed version)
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
    }) {
      const formatDate = (dateStr, withDay = false) => {
        if (!dateStr) return "-";
        const d = new Date(dateStr);
        if (withDay) {
          const monthDay = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
          const weekday = d.toLocaleDateString("en-US", { weekday: "long" });
          return `${monthDay}, ${weekday}`;
        }
        return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      };

      const calculateDays = (s, e) => {
        if (!s || !e) return 0;
        const start = new Date(s);
        const end = new Date(e);
        const diff = (end - start) / (1000 * 60 * 60 * 24);
        return Math.floor(diff) + 1;
      };

      let headerLineLabel = "Leave Info";
      let headerLineValue = "-";
      let box1Label = "Info";
      let box1Value = "-";
      let box2Label = "Details";
      let box2Value = "-";

      if (type === "full-range") {
        const days = calculateDays(startDate, endDate);
        headerLineLabel = "Leave Duration";
        headerLineValue = `${formatDate(startDate)} – ${formatDate(endDate)}`;
        box1Label = "Full / Long Days";
        box1Value = days;
        box2Label = "Start → End";
        box2Value = `${formatDate(startDate)} → ${formatDate(endDate)}`;
      } else if (type === "full-single") {
        headerLineLabel = "Leave Date";
        headerLineValue = formatDate(startDate, true);
        box1Label = "Full / Long Days";
        box1Value = 1;
        box2Label = "Date & Day";
        box2Value = formatDate(startDate, true);
      } else if (type === "half") {
        const slotLabel = slot === "FN" ? "Forenoon (FN)" : "Afternoon (AN)";
        headerLineLabel = "Leave Date";
        headerLineValue = formatDate(startDate, true);
        box1Label = "Half Day";
        box1Value = "0.5";
        box2Label = "Slot";
        box2Value = slotLabel;
      } else if (type === "permission") {
        headerLineLabel = "Permission Date";
        headerLineValue = formatDate(startDate, true);
        box1Label = "Duration";
        box1Value = `${durationHours || 0} Hours`;
        box2Label = "Time";
        box2Value = `${startTime || "-"} → ${endTime || "-"}`;
      }

      return (
        <div className="bg-white rounded-lg border p-5 shadow-sm">
          <h3 className="font-semibold text-gray-800 text-lg">{employeeName}</h3>
          <p className="text-sm text-gray-500 mb-3">Leave Summary</p>

          <p className="text-sm mb-3">
            <strong>{headerLineLabel}:</strong> {headerLineValue}
          </p>

          {reason && (
            <div className="mb-3">
              <span className="text-xs font-semibold text-gray-700">Reason:</span>
              <span className="ml-2 text-sm text-gray-800">{reason}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 my-3">
            <div className="bg-green-50 p-3 rounded-lg text-center border border-green-200">
              <p className="text-xs text-gray-600">{box1Label}</p>
              <p className="text-xl font-bold text-green-600">{box1Value}</p>
            </div>

            <div className="bg-blue-50 p-3 rounded-lg text-center border border-blue-200">
              <p className="text-xs text-gray-600">{box2Label}</p>
              <p className="text-sm font-semibold text-blue-700">{box2Value}</p>
            </div>
          </div>

          <div className="text-right mt-3">
            <span className="px-3 py-1 rounded text-xs font-semibold bg-gray-200 text-gray-700">{status}</span>
          </div>
        </div>
      );
    }
          {reason && (
            <div className="mb-3">
              <span className="text-xs font-semibold text-gray-700">Reason:</span>
              <span className="ml-2 text-sm text-gray-800">{reason}</span>
            </div>
          )}

          {/* SUMMARY BOXES */}
          <div className="grid grid-cols-2 gap-3 my-3">
            {/* BOX 1 */}
            <div className="bg-green-50 p-3 rounded-lg text-center border border-green-200">
              <p className="text-xs text-gray-600">{box1Label}</p>
              <p className="text-xl font-bold text-green-600">{box1Value}</p>
            </div>
            {/* BOX 2 */}
            <div className="bg-blue-50 p-3 rounded-lg text-center border border-blue-200">
              <p className="text-xs text-gray-600">{box2Label}</p>
              <p className="text-sm font-semibold text-blue-700">{box2Value}</p>
            </div>
          </div>

          {/* STATUS */}
          <div className="text-right mt-3">
            <span className="px-3 py-1 rounded text-xs font-semibold bg-gray-200 text-gray-700">{status}</span>
          </div>
        </div>
      );
