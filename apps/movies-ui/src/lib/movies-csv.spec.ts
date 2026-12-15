import { moviesToCsv } from "./movies-csv";

describe("moviesToCsv", () => {
  it("exports only title, subtitle, and disk ID with valid CSV escaping", () => {
    expect(moviesToCsv([
      { title: "The \"Great\", Film", subtitle: "A\nsubtitle", diskid: "R01F1" },
      { title: "Untitled", subtitle: "", diskid: undefined },
    ])).toBe(
      "\"title\",\"subtitle\",\"diskid\"\r\n" +
      "\"The \"\"Great\"\", Film\",\"A\nsubtitle\",\"R01F1\"\r\n" +
      "\"Untitled\",\"\",\"\"",
    );
  });

  it("protects spreadsheet formula-like metadata", () => {
    expect(moviesToCsv([
      { title: "=HYPERLINK(\"https://example.com\")", subtitle: "-2+3", diskid: "@SUM(A1)" },
    ])).toBe(
      "\"title\",\"subtitle\",\"diskid\"\r\n" +
      "\"'=HYPERLINK(\"\"https://example.com\"\")\",\"'-2+3\",\"'@SUM(A1)\"",
    );
  });
});
