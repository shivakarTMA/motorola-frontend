export const formatNumber = (value) =>
  value == null ? "-" : Number(value).toLocaleString("en-IN");

export const openRate = (opened, sent) => {
  if (!sent) return "0%";
  return `${Math.round((opened / sent) * 1000) / 10}%`;
};

export const getGroupText = (row) =>
  row?.all_groups
    ? "All"
    : (row?.circle_groups || []).map((g) => g.name).join(", ") || "--";

export const getTribeText = (row) =>
  row?.all_tribes
    ? "All"
    : (row?.tribes || []).map((t) => t.name).join(", ") || "--";

export const statusClass = (status) => {
  switch (status) {
    case "SENT":
      return "bg-green-100 text-green-700";
    case "SCHEDULED":
      return "bg-blue-100 text-blue-700";
    case "FAILED":
      return "bg-red-100 text-red-700";
    case "CANCELED":
      return "bg-red-100 text-red-700";
    default:
      return "bg-gray-100 text-gray-600";
  }
};
