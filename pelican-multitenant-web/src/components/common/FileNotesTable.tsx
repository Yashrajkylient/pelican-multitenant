import type React from "react";

export interface FileNotesTableProps<TItem extends object = object> {
  title: string;
  columns: {
    main: string;
    renderMain: (item: TItem) => React.ReactNode;
    renderMainText: (item: TItem) => string;
    renderDate: (item: TItem) => React.ReactNode;
  };
  data: TItem[] | null | undefined;
  showLeadId?: boolean;
  isFileTable?: boolean;
  wrap?: boolean;
  // onDelete: (item: any) => void;
  // onEdit?: (item: any) => void;
}
export function FileNotesTable<TItem extends object = object>({
  title,
  columns,
  data,
  showLeadId = true,
  isFileTable: _isFileTable = false,
  wrap = false,
  // onDelete,
  // onEdit,
}: FileNotesTableProps<TItem>) {
  const rows = Array.isArray(data) ? data : [];
  return (
    <div className="w-fulla mt-6">
      <h3 className="text-sm font-medium mb-2">{title}</h3>

      <div className="border rounded-xl overflow-hidden">
        {/* Header */}
        {/* <div className="flex justify-between text-left bg-indigo-50 text-xs font-semibold text-gray-700 p-3 gap-8">
            <div className="w-[100px]">{columns.main}</div>
            <div className="w-[100px]">Added</div>
            {showLeadId && <div className="">Lead ID</div>}
          
          </div>*/}
        <table className="notes-and-files-table">
          <thead>
            <tr className="bg-indigo-50 text-xs font-semibold text-gray-700 p-3">
              <th>{columns.main}</th>
              <th>Added</th>
              {showLeadId && <th className="w-[100px]">Lead ID</th>}
            </tr>
          </thead>
          <tbody>
            {rows.length > 0 ? (
              rows.map((item, idx: number) => (
                <tr key={idx}>
                  <td
                    className={` ${
                      wrap ? "whitespace-normal break-words" : "truncate max-w-[100px]"
                    }`}
                    title={!wrap ? columns.renderMainText(item) : ""}
                  >
                    {columns.renderMain(item)}
                  </td>

                  {/* Added */}
                  <td className="w-[100px]">{columns.renderDate(item)}</td>

                  {/* Lead ID */}
                  {showLeadId && (
                    <td className="w-[100px]">
                      {"lead_id" in (item as object)
                        ? String((item as { lead_id?: unknown }).lead_id ?? "N/A")
                        : "N/A"}
                    </td>
                  )}
                </tr>
              ))
            ) : (
              <tr className="p-3 text-center text-gray-500 text-sm">
                <td colSpan={showLeadId ? 3 : 2}>No records found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
