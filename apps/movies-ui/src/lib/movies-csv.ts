type CsvMovie = {
  title: string;
  subtitle: string;
  diskid?: string;
};

const escapeCsvValue = (value: string | undefined) => {
  const normalized = value ?? "";
  // Prevent spreadsheet applications from interpreting movie metadata as a formula.
  const safeValue = /^[\t\r ]*[=+\-@]/.test(normalized)
    ? `${String.fromCharCode(39)}${normalized}`
    : normalized;
  return `"${safeValue.replace(/"/g, "\"\"")}"`;
};

export function moviesToCsv(movies: CsvMovie[]) {
  const rows = [
    ["title", "subtitle", "diskid"],
    ...movies.map(({ title, subtitle, diskid }) => [title, subtitle, diskid ?? ""]),
  ];

  return rows.map((row) => row.map(escapeCsvValue).join(",")).join("\r\n");
}

export function downloadMoviesCsv(csv: string) {
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `movies-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
